package com.passbox.service;

import com.passbox.common.ApiException;
import com.passbox.common.ErrorCode;
import com.passbox.config.PassBoxProperties;
import io.minio.BucketExistsArgs;
import io.minio.MakeBucketArgs;
import io.minio.MinioClient;
import io.minio.PutObjectArgs;
import io.minio.SetBucketPolicyArgs;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Tải ảnh/video bằng chứng lên MinIO. Chỉ nhận định dạng và kích thước đã chốt trong contract. */
@Service
public class StorageService {

    private static final long MAX_IMAGE_BYTES = 5L * 1024 * 1024;
    private static final long MAX_VIDEO_BYTES = 25L * 1024 * 1024;
    private static final Map<String, Set<String>> ALLOWED = Map.of(
        "image", Set.of("image/jpeg", "image/png", "image/webp"),
        "video", Set.of("video/mp4", "video/webm")
    );
    private static final Map<String, String> EXTENSIONS = Map.of(
        "image/jpeg", ".jpg",
        "image/png", ".png",
        "image/webp", ".webp",
        "video/mp4", ".mp4",
        "video/webm", ".webm"
    );

    private final MinioClient client;
    private final String bucket;
    private final String publicBaseUrl;

    public StorageService(PassBoxProperties properties) {
        PassBoxProperties.Minio minio = properties.getMinio();
        this.client = MinioClient.builder()
            .endpoint(minio.getEndpoint())
            .credentials(minio.getAccessKey(), minio.getSecretKey())
            .build();
        this.bucket = minio.getBucket();
        this.publicBaseUrl = minio.getEndpoint().replaceAll("/+$", "") + "/" + bucket + "/";
    }

    public UploadResult upload(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, "Tệp tải lên rỗng");
        }
        String contentType = file.getContentType() == null
            ? ""
            : file.getContentType().toLowerCase(Locale.ROOT);
        String kind = ALLOWED.entrySet().stream()
            .filter(e -> e.getValue().contains(contentType))
            .map(Map.Entry::getKey)
            .findFirst()
            .orElseThrow(() -> new ApiException(
                ErrorCode.VALIDATION_ERROR,
                "Chỉ nhận ảnh JPEG/PNG/WEBP hoặc video MP4/WEBM"
            ));
        long limit = "image".equals(kind) ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
        if (file.getSize() > limit) {
            throw new ApiException(
                ErrorCode.VALIDATION_ERROR,
                "Tệp vượt quá giới hạn " + (limit / (1024 * 1024)) + " MB"
            );
        }

        String objectKey = kind + "/" + UUID.randomUUID() + EXTENSIONS.get(contentType);
        ensureBucket();
        try (InputStream in = file.getInputStream()) {
            client.putObject(PutObjectArgs.builder()
                .bucket(bucket)
                .object(objectKey)
                .stream(in, file.getSize(), -1)
                .contentType(contentType)
                .build());
        } catch (IOException e) {
            throw new ApiException(ErrorCode.INTERNAL_ERROR, "Không đọc được tệp tải lên");
        } catch (Exception e) {
            throw new ApiException(ErrorCode.INTERNAL_ERROR, "Không tải được tệp lên kho lưu trữ");
        }
        return new UploadResult(publicBaseUrl + objectKey, contentType, file.getSize());
    }

    private void ensureBucket() {
        try {
            if (client.bucketExists(BucketExistsArgs.builder().bucket(bucket).build())) {
                return;
            }
            client.makeBucket(MakeBucketArgs.builder().bucket(bucket).build());
            client.setBucketPolicy(SetBucketPolicyArgs.builder()
                .bucket(bucket)
                .config(publicReadPolicy())
                .build());
        } catch (Exception e) {
            throw new ApiException(ErrorCode.INTERNAL_ERROR, "Không kết nối được kho lưu trữ MinIO");
        }
    }

    private String publicReadPolicy() {
        return """
            {
              "Version": "2012-10-17",
              "Statement": [{
                "Effect": "Allow",
                "Principal": {"AWS": ["*"]},
                "Action": ["s3:GetObject"],
                "Resource": ["arn:aws:s3:::%s/*"]
              }]
            }
            """.formatted(bucket);
    }

    public record UploadResult(String url, String contentType, long size) {
    }
}
