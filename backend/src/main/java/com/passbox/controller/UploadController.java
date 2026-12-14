package com.passbox.controller;

import com.passbox.service.StorageService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/v1")
public class UploadController {

    private final StorageService storageService;

    public UploadController(StorageService storageService) {
        this.storageService = storageService;
    }

    @PostMapping(value = "/uploads", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('USER', 'HUB_STAFF')")
    public ResponseEntity<UploadResponse> upload(@RequestParam("file") MultipartFile file) {
        StorageService.UploadResult result = storageService.upload(file);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(new UploadResponse(result.url(), result.contentType(), result.size()));
    }

    public record UploadResponse(String url, String contentType, long size) {
    }
}
