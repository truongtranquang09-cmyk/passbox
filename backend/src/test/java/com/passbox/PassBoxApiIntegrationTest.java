package com.passbox;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.passbox.config.PassBoxProperties;
import com.passbox.domain.entity.Handover;
import com.passbox.domain.entity.StorageSlot;
import com.passbox.domain.enums.ListingSize;
import com.passbox.domain.enums.OfferStatus;
import com.passbox.domain.enums.SlotStatus;
import com.passbox.integration.payment.MockVietQrPaymentGateway;
import com.passbox.repository.HandoverRepository;
import com.passbox.repository.OfferRepository;
import com.passbox.repository.StorageSlotRepository;
import com.passbox.scheduler.TimerService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PassBoxApiIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private PassBoxProperties properties;
    @Autowired private HandoverRepository handoverRepository;
    @Autowired private OfferRepository offerRepository;
    @Autowired private StorageSlotRepository storageSlotRepository;
    @Autowired private TimerService timerService;

    private String login(String phone, String password) throws Exception {
        String body = "{\"phone\":\"" + phone + "\",\"password\":\"" + password + "\"}";
        MvcResult res = mockMvc.perform(post("/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.tokenType").value("Bearer"))
            .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("accessToken").asText();
    }

    @Test
    void authKycPolicyAndRbacFlow() throws Exception {
        // Register new user -> UNVERIFIED -> blocked by QT01 KYC_REQUIRED
        MvcResult reg = mockMvc.perform(post("/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Nguyen Test\",\"phone\":\"0988111222\",\"password\":\"Secret@2026\",\"role\":\"USER\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.user.ekycStatus").value("UNVERIFIED"))
            .andExpect(jsonPath("$.user.creditScore").value(80))
            .andReturn();

        JsonNode regJson = objectMapper.readTree(reg.getResponse().getContentAsString());
        String newToken = regJson.get("accessToken").asText();
        String refreshToken = regJson.get("refreshToken").asText();

        // Refresh token works
        mockMvc.perform(post("/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"refreshToken\":\"" + refreshToken + "\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.accessToken").isNotEmpty());

        // Unverified user cannot create listing -> 403 KYC_REQUIRED
        mockMvc.perform(post("/v1/listings")
                .header("Authorization", "Bearer " + newToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"category":"OTHER","title":"Balo laptop cu","price":200000,"wearPercent":10,
                     "accessories":"Day deo","sizeClass":"S","videoUrl":"https://v.mp4",
                     "location":{"lat":21.0045,"lng":105.8431}}
                    """))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value("KYC_REQUIRED"));

        // Verify eKYC -> VERIFIED
        mockMvc.perform(post("/v1/kyc/verify")
                .header("Authorization", "Bearer " + newToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"cccdNumber\":\"001200012345\",\"phone\":\"0988111222\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.ekycStatus").value("VERIFIED"));

        // Admin policy GET & PUT; USER gets 403 FORBIDDEN
        mockMvc.perform(get("/v1/admin/policies").header("Authorization", "Bearer " + newToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        String adminToken = login("0901000001", "PassBox@2026");
        mockMvc.perform(get("/v1/admin/policies").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.feeRate").value(0.05))
            .andExpect(jsonPath("$.vatRate").value(0.08));
    }

    @Test
    void spatialSearchHubApplicationStaffAndArbitratorFlow() throws Exception {
        // Public search listings near Bach Khoa within 3km
        mockMvc.perform(get("/v1/listings?lat=21.0045&lng=105.8431&radiusKm=3"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items").isArray())
            .andExpect(jsonPath("$.totalElements").isNumber());

        // Public search active hubs with FREE slot size M
        mockMvc.perform(get("/v1/hubs?lat=21.0045&lng=105.8431&radiusKm=3&sizeClass=M"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items[0].hubId").value("HUB-0007"));

        // Register a new PARTNER -> submit hub application -> ADMIN approves -> creates Hub + Slots -> PARTNER creates & deactivates staff
        MvcResult partnerReg = mockMvc.perform(post("/v1/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Partner Moi\",\"phone\":\"0988333444\",\"password\":\"Secret@2026\",\"role\":\"PARTNER\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        String partnerToken = objectMapper.readTree(partnerReg.getResponse().getContentAsString()).get("accessToken").asText();

        MvcResult appRes = mockMvc.perform(post("/v1/hub-applications")
                .header("Authorization", "Bearer " + partnerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "organizationName": "MiniMart Cau Giay",
                      "hubName": "PassBox Hub Cau Giay",
                      "address": "100 Xuan Thuy, Cau Giay, Ha Noi",
                      "location": {"lat": 21.0368, "lng": 105.7825},
                      "facilities": ["TEST_TABLE", "POWER_OUTLET"],
                      "openingHours": "07:00-22:00",
                      "photos": ["https://minio.local/hub1.jpg"],
                      "slotSpecs": [{"size": "S", "count": 2}, {"size": "M", "count": 1}]
                    }
                    """))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.approvalStatus").value("PENDING"))
            .andReturn();
        String partnerId = objectMapper.readTree(appRes.getResponse().getContentAsString()).get("partnerId").asText();

        String adminToken = login("0901000001", "PassBox@2026");
        MvcResult decRes = mockMvc.perform(post("/v1/admin/hub-applications/" + partnerId + "/decision")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"APPROVE\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.approvalStatus").value("APPROVED"))
            .andExpect(jsonPath("$.hubId").isNotEmpty())
            .andReturn();
        String newHubId = objectMapper.readTree(decRes.getResponse().getContentAsString()).get("hubId").asText();

        MvcResult staffRes = mockMvc.perform(post("/v1/partner/hubs/" + newHubId + "/staff")
                .header("Authorization", "Bearer " + partnerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Staff Cau Giay\",\"phone\":\"0988555666\",\"password\":\"Secret@2026\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.role").value("HUB_STAFF"))
            .andReturn();
        String staffId = objectMapper.readTree(staffRes.getResponse().getContentAsString()).get("userId").asText();

        mockMvc.perform(delete("/v1/partner/hubs/" + newHubId + "/staff?userId=" + staffId)
                .header("Authorization", "Bearer " + partnerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.isActive").value(false));

        // Admin creates & deactivates an arbitrator
        MvcResult arbRes = mockMvc.perform(post("/v1/admin/arbitrators")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"fullName\":\"Arbitrator 2\",\"phone\":\"0988777888\",\"password\":\"Secret@2026\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.role").value("ARBITRATOR"))
            .andReturn();
        String arbId = objectMapper.readTree(arbRes.getResponse().getContentAsString()).get("userId").asText();

        mockMvc.perform(delete("/v1/admin/arbitrators?userId=" + arbId)
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.isActive").value(false));
    }

    @Test
    void fullHubElectronicHiddenDefectDisputeAndAppealFlow() throws Exception {
        String sellerToken = login("0901000005", "PassBox@2026");
        String buyerToken = login("0901000004", "PassBox@2026");
        String staffToken = login("0901000007", "PassBox@2026");
        String arbitToken = login("0901000002", "PassBox@2026");
        String adminToken = login("0901000001", "PassBox@2026");

        // 1. Seller creates electronic listing
        MvcResult lstRes = mockMvc.perform(post("/v1/listings")
                .header("Authorization", "Bearer " + sellerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "category": "ELECTRONICS",
                      "title": "Loa Bluetooth JBL Flip 6 cu",
                      "description": "Con bao hanh, am thanh tot",
                      "price": 300000,
                      "wearPercent": 10,
                      "serialOrImei": "SN-JBL-9991",
                      "accessories": "Hop, day sac",
                      "sizeClass": "M",
                      "videoUrl": "https://minio.local/jbl.mp4",
                      "imageUrls": ["https://minio.local/jbl1.jpg"],
                      "location": {"lat": 21.0050, "lng": 105.8440}
                    }
                    """))
            .andExpect(status().isCreated())
            .andReturn();
        String listingId = objectMapper.readTree(lstRes.getResponse().getContentAsString()).get("listingId").asText();

        // 2. Buyer creates Offer -> Seller counters -> Buyer accepts
        MvcResult ofr1 = mockMvc.perform(post("/v1/listings/" + listingId + "/offers")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"price\":280000}"))
            .andExpect(status().isCreated())
            .andReturn();
        String offer1Id = objectMapper.readTree(ofr1.getResponse().getContentAsString()).get("offerId").asText();

        MvcResult ofr2 = mockMvc.perform(post("/v1/offers/" + offer1Id + "/respond")
                .header("Authorization", "Bearer " + sellerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"action\":\"COUNTER\",\"counterPrice\":300000}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.round").value(2))
            .andReturn();
        String offer2Id = objectMapper.readTree(ofr2.getResponse().getContentAsString()).get("offerId").asText();

        mockMvc.perform(post("/v1/offers/" + offer2Id + "/respond")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"action\":\"ACCEPT\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ACCEPTED"));

        // 3. Buyer creates Order via HUB-0007 (300000 + 15000 + 1200 = 316200)
        MvcResult ordRes = mockMvc.perform(post("/v1/orders")
                .header("Authorization", "Bearer " + buyerToken)
                .header("Idempotency-Key", "idem-order-hub-e2e-001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"offerId\":\"" + offer2Id + "\",\"handoverType\":\"HUB\",\"hubId\":\"HUB-0007\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.totalAmount").value(316200))
            .andReturn();
        String orderId = objectMapper.readTree(ordRes.getResponse().getContentAsString()).get("orderId").asText();

        // 4. Buyer pays via QR -> bad webhook sig returns 401 -> valid webhook sig locks escrow
        MvcResult payRes = mockMvc.perform(post("/v1/orders/" + orderId + "/payments")
                .header("Authorization", "Bearer " + buyerToken)
                .header("Idempotency-Key", "idem-pay-qr-e2e-001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"method\":\"QR\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("PENDING"))
            .andReturn();
        String paymentId = objectMapper.readTree(payRes.getResponse().getContentAsString()).get("paymentId").asText();

        String webhookBody = "{\"paymentId\":\"" + paymentId + "\",\"status\":\"PAID\",\"amount\":316200,\"transactionRef\":\"TXN-E2E-001\"}";
        mockMvc.perform(post("/v1/payments/webhook")
                .header("X-Signature", "sha256=invalidsig")
                .contentType(MediaType.APPLICATION_JSON)
                .content(webhookBody))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.code").value("INVALID_SIGNATURE"));

        String validSig = "sha256=" + MockVietQrPaymentGateway.hmacSha256Hex(properties.getWebhook().getSecret(), webhookBody);
        mockMvc.perform(post("/v1/payments/webhook")
                .header("X-Signature", validSig)
                .contentType(MediaType.APPLICATION_JSON)
                .content(webhookBody))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.received").value(true));

        // 5. Hub check-in (using slot code "A-12") + seal-label + verify pickup
        mockMvc.perform(post("/v1/hub/orders/" + orderId + "/check-in")
                .header("Authorization", "Bearer " + staffToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"hubId\":\"HUB-0007\",\"slotId\":\"A-12\",\"photos\":[\"checkin-1.jpg\"]}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("STORED"));

        mockMvc.perform(get("/v1/hub/orders/" + orderId + "/seal-label")
                .header("Authorization", "Bearer " + staffToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.slotCode").value("A-12"));

        Handover handover = handoverRepository.findByOrderId(orderId).orElseThrow();
        mockMvc.perform(post("/v1/hub/pickups/verify")
                .header("Authorization", "Bearer " + staffToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"pickupCode\":\"" + handover.getPickupCode() + "\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("INSPECTING"));

        // 6. Buyer accepts electronic item -> HOLDING (24h warranty)
        mockMvc.perform(post("/v1/orders/" + orderId + "/accept")
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("HOLDING"))
            .andExpect(jsonPath("$.holdUntil").isNotEmpty());

        // 7. Buyer opens hidden defect dispute -> AWAITING_RETURN
        MvcResult dspRes = mockMvc.perform(post("/v1/orders/" + orderId + "/disputes")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"Loa bi re khi bat am luong lon\",\"evidenceUrls\":[\"https://v.mp4\"]}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.status").value("AWAITING_RETURN"))
            .andReturn();
        String disputeId = objectMapper.readTree(dspRes.getResponse().getContentAsString()).get("disputeId").asText();

        // 8. Arbitrator tries REFUND_BUYER before item returned -> 422 ITEM_NOT_AT_HUB (D-13)
        mockMvc.perform(post("/v1/admin/disputes/" + disputeId + "/decision")
                .header("Authorization", "Bearer " + arbitToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"REFUND_BUYER\",\"reason\":\"Hoan tien som\",\"penalizedParty\":\"SELLER\"}"))
            .andExpect(status().isUnprocessableEntity())
            .andExpect(jsonPath("$.code").value("ITEM_NOT_AT_HUB"));

        // 9. Hub confirms returned item -> OPEN -> Arbitrator requests evidence -> Buyer adds evidence -> Arbitrator decides -> Seller appeals -> Admin finalizes
        mockMvc.perform(post("/v1/hub/orders/" + orderId + "/incident-report")
                .header("Authorization", "Bearer " + staffToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"incidentType\":\"HIDDEN_DEFECT_RETURN_RECEIVED\",\"reason\":\"Da nhan lai loa tai Hub\",\"photos\":[\"return1.jpg\"]}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("OPEN"))
            .andExpect(jsonPath("$.itemAtHub").value(true));

        mockMvc.perform(post("/v1/admin/disputes/" + disputeId + "/request-evidence")
                .header("Authorization", "Bearer " + arbitToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"note\":\"Vui long cung cap video serial\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("AWAITING_EVIDENCE"));

        mockMvc.perform(post("/v1/disputes/" + disputeId + "/evidence")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\":\"BUYER_VIDEO\",\"url\":\"https://minio.local/serial.mp4\",\"note\":\"Video ro serial\"}"))
            .andExpect(status().isCreated());

        mockMvc.perform(post("/v1/admin/disputes/" + disputeId + "/decision")
                .header("Authorization", "Bearer " + arbitToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"PARTIAL_REFUND\",\"refundAmount\":100000,\"reason\":\"Loi nhe loa\",\"penalizedParty\":\"NONE\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("DECIDED"))
            .andExpect(jsonPath("$.appealUntil").isNotEmpty());

        mockMvc.perform(post("/v1/disputes/" + disputeId + "/appeal")
                .header("Authorization", "Bearer " + sellerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"reason\":\"Toi khong dong y phan quyet vi loa hoat dong binh thuong\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("APPEALED"));

        // Same arbitrator cannot decide appeal -> 403 FORBIDDEN (D-11)
        mockMvc.perform(post("/v1/admin/disputes/" + disputeId + "/decision")
                .header("Authorization", "Bearer " + arbitToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"PARTIAL_REFUND\",\"refundAmount\":100000,\"reason\":\"Giu nguyen\",\"penalizedParty\":\"NONE\"}"))
            .andExpect(status().isForbidden());

        // Admin makes final decision -> CLOSED immediately & Order COMPLETED
        mockMvc.perform(post("/v1/admin/disputes/" + disputeId + "/decision")
                .header("Authorization", "Bearer " + adminToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"decision\":\"PARTIAL_REFUND\",\"refundAmount\":100000,\"reason\":\"Chot hoan 100k\",\"penalizedParty\":\"NONE\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CLOSED"));

        // 10. Buyer submits 5-star Review after COMPLETED
        mockMvc.perform(post("/v1/orders/" + orderId + "/reviews")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"stars\":5,\"comment\":\"Xu ly tranh chap minh bach\"}"))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.stars").value(5));
    }

    @Test
    void offerIsConsumedByOrderAndListingCanBeRenegotiatedAfterCancel() throws Exception {
        String sellerToken = login("0901000005", "PassBox@2026");
        String buyerToken = login("0901000004", "PassBox@2026");

        MvcResult lstRes = mockMvc.perform(post("/v1/listings")
                .header("Authorization", "Bearer " + sellerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "category": "OTHER",
                      "title": "Ke sach go nho",
                      "description": "Ke sach con tot",
                      "price": 200000,
                      "wearPercent": 10,
                      "accessories": "Khong",
                      "sizeClass": "S",
                      "videoUrl": "https://minio.local/ke.mp4",
                      "location": {"lat": 21.0045, "lng": 105.8431}
                    }
                    """))
            .andExpect(status().isCreated())
            .andReturn();
        String listingId = objectMapper.readTree(lstRes.getResponse().getContentAsString()).get("listingId").asText();

        String firstOfferId = acceptOffer(listingId, buyerToken, sellerToken, 180000);
        String firstOrderId = createHubOrder(buyerToken, firstOfferId, "idem-consumed-order-001");
        assertThat(offerRepository.findById(firstOfferId).orElseThrow().getStatus())
            .isEqualTo(OfferStatus.CONSUMED);

        mockMvc.perform(post("/v1/orders/" + firstOrderId + "/cancel")
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("CANCELLED"));

        // Index ACCEPTED đã được giải phóng nên Offer mới trên cùng listing vẫn được chấp nhận.
        String secondOfferId = acceptOffer(listingId, buyerToken, sellerToken, 190000);
        String secondOrderId = createHubOrder(buyerToken, secondOfferId, "idem-consumed-order-002");
        assertThat(secondOrderId).isNotEqualTo(firstOrderId);
        assertThat(offerRepository.findById(secondOfferId).orElseThrow().getStatus())
            .isEqualTo(OfferStatus.CONSUMED);
        assertThat(offerRepository.findById(firstOfferId).orElseThrow().getStatus())
            .isEqualTo(OfferStatus.CONSUMED);
    }

    @Test
    void listEndpointsAreScopedToCallerAndPickupCodeIsBuyerOnly() throws Exception {
        String sellerToken = login("0901000005", "PassBox@2026");
        String buyerToken = login("0901000004", "PassBox@2026");
        String staffToken = login("0901000007", "PassBox@2026");
        String adminToken = login("0901000001", "PassBox@2026");

        MvcResult lstRes = mockMvc.perform(post("/v1/listings")
                .header("Authorization", "Bearer " + sellerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {
                      "category": "HOME_APPLIANCES",
                      "title": "Noi chien mini cho demo danh sach",
                      "description": "Dung tot, con hop",
                      "price": 20000,
                      "wearPercent": 10,
                      "accessories": "Hop",
                      "sizeClass": "M",
                      "videoUrl": "https://minio.local/noi.mp4",
                      "location": {"lat": 21.0048, "lng": 105.8436}
                    }
                    """))
            .andExpect(status().isCreated())
            .andReturn();
        String listingId = objectMapper.readTree(lstRes.getResponse().getContentAsString()).get("listingId").asText();

        // Hộp thư đề xuất: người bán thấy đề xuất gửi tới mình, người mua thấy đề xuất mình gửi.
        String offerId = acceptOffer(listingId, buyerToken, sellerToken, 18000);

        MvcResult buyerOffersRes = mockMvc.perform(get("/v1/offers")
                .param("role", "BUYER")
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isOk())
            .andReturn();
        assertThat(offerIdsOf(buyerOffersRes)).contains(offerId);

        MvcResult sellerOffersRes = mockMvc.perform(get("/v1/offers")
                .param("role", "SELLER")
                .header("Authorization", "Bearer " + sellerToken))
            .andExpect(status().isOk())
            .andReturn();
        assertThat(offerIdsOf(sellerOffersRes)).contains(offerId);

        // Nhân viên Hub và Admin không có role USER nên bị chặn 403.
        mockMvc.perform(get("/v1/offers").header("Authorization", "Bearer " + staffToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/v1/offers").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/v1/offers").param("role", "ADMIN")
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isBadRequest());

        // Tin của tôi: chỉ tin do chính người gọi đăng.
        MvcResult myListingsRes = mockMvc.perform(get("/v1/users/me/listings")
                .header("Authorization", "Bearer " + sellerToken))
            .andExpect(status().isOk())
            .andReturn();
        assertThat(listingIdsOf(myListingsRes)).contains(listingId);

        MvcResult buyerListingsRes = mockMvc.perform(get("/v1/users/me/listings")
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isOk())
            .andReturn();
        assertThat(listingIdsOf(buyerListingsRes)).doesNotContain(listingId);

        // Đơn hàng: buyer/seller thấy đơn của mình theo role, admin bị chặn.
        String orderId = createHubOrder(buyerToken, offerId, "idem-list-scope-001");

        MvcResult buyerOrdersRes = mockMvc.perform(get("/v1/orders")
                .param("role", "BUYER")
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isOk())
            .andReturn();
        assertThat(orderIdsOf(buyerOrdersRes)).contains(orderId);

        MvcResult sellerOrdersRes = mockMvc.perform(get("/v1/orders")
                .param("role", "SELLER")
                .header("Authorization", "Bearer " + sellerToken))
            .andExpect(status().isOk())
            .andReturn();
        assertThat(orderIdsOf(sellerOrdersRes)).contains(orderId);

        mockMvc.perform(get("/v1/orders").header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isForbidden());

        // Hub chỉ thấy đơn tại Hub của mình; người mua không gọi được endpoint Hub.
        mockMvc.perform(get("/v1/hub/orders").header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isForbidden());
        MvcResult hubOrdersRes = mockMvc.perform(get("/v1/hub/orders")
                .header("Authorization", "Bearer " + staffToken))
            .andExpect(status().isOk())
            .andReturn();
        assertThat(orderIdsOf(hubOrdersRes)).contains(orderId);

        // Thanh toán ví + check-in để sinh mã nhận hàng.
        mockMvc.perform(post("/v1/orders/" + orderId + "/payments")
                .header("Authorization", "Bearer " + buyerToken)
                .header("Idempotency-Key", "idem-list-scope-pay-001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"method\":\"WALLET\"}"))
            .andExpect(status().isOk());

        StorageSlot slot = storageSlotRepository.findByHubIdOrderByCodeAsc("HUB-0007").stream()
            .filter(s -> s.getStatus() == SlotStatus.FREE && s.getSize() == ListingSize.M)
            .findFirst()
            .orElseThrow();
        mockMvc.perform(post("/v1/hub/orders/" + orderId + "/check-in")
                .header("Authorization", "Bearer " + staffToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"hubId\":\"HUB-0007\",\"slotId\":\"" + slot.getCode() + "\",\"photos\":[\"checkin-list.jpg\"]}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("STORED"));

        Handover handover = handoverRepository.findByOrderId(orderId).orElseThrow();
        mockMvc.perform(get("/v1/orders/" + orderId + "/pickup-code")
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.orderId").value(orderId))
            .andExpect(jsonPath("$.pickupCode").value(handover.getPickupCode()));

        // Người bán và nhân viên Hub không được đọc mã nhận hàng.
        mockMvc.perform(get("/v1/orders/" + orderId + "/pickup-code")
                .header("Authorization", "Bearer " + sellerToken))
            .andExpect(status().isForbidden());
        mockMvc.perform(get("/v1/orders/" + orderId + "/pickup-code")
                .header("Authorization", "Bearer " + staffToken))
            .andExpect(status().isForbidden());
    }

    private java.util.List<String> offerIdsOf(MvcResult res) throws Exception {
        return idsOf(res, "offerId");
    }

    private java.util.List<String> orderIdsOf(MvcResult res) throws Exception {
        return idsOf(res, "orderId");
    }

    private java.util.List<String> listingIdsOf(MvcResult res) throws Exception {
        return idsOf(res, "listingId");
    }

    private java.util.List<String> idsOf(MvcResult res, String field) throws Exception {
        JsonNode items = objectMapper.readTree(res.getResponse().getContentAsString()).get("items");
        java.util.List<String> ids = new java.util.ArrayList<>();
        items.forEach(item -> ids.add(item.get(field).asText()));
        return ids;
    }

    private String acceptOffer(String listingId, String buyerToken, String sellerToken, long price)
        throws Exception {
        MvcResult offer = mockMvc.perform(post("/v1/listings/" + listingId + "/offers")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"price\":" + price + "}"))
            .andExpect(status().isCreated())
            .andReturn();
        String offerId = objectMapper.readTree(offer.getResponse().getContentAsString()).get("offerId").asText();
        mockMvc.perform(post("/v1/offers/" + offerId + "/respond")
                .header("Authorization", "Bearer " + sellerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"action\":\"ACCEPT\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("ACCEPTED"));
        return offerId;
    }

    private String createHubOrder(String buyerToken, String offerId, String idempotencyKey) throws Exception {
        MvcResult res = mockMvc.perform(post("/v1/orders")
                .header("Authorization", "Bearer " + buyerToken)
                .header("Idempotency-Key", idempotencyKey)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"offerId\":\"" + offerId + "\",\"handoverType\":\"HUB\",\"hubId\":\"HUB-0007\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).get("orderId").asText();
    }

    @Test
    void p2pWalletFlowAndWantedRequestSwapFlow() throws Exception {
        String buyerToken = login("0901000004", "PassBox@2026");
        String sellerToken = login("0901000005", "PassBox@2026");

        // WantedRequest -> Seller quotes -> Buyer accepts -> P2P Order -> Wallet pay -> Seller QR -> Buyer scan -> COMPLETED
        MvcResult wrRes = mockMvc.perform(post("/v1/wanted-requests")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"category\":\"HOME_APPLIANCES\",\"title\":\"Tim mua noi chien\",\"specs\":\"Dung tich 5L\",\"budget\":700000}"))
            .andExpect(status().isCreated())
            .andReturn();
        String wrId = objectMapper.readTree(wrRes.getResponse().getContentAsString()).get("requestId").asText();

        MvcResult quoteRes = mockMvc.perform(post("/v1/wanted-requests/" + wrId + "/quotes")
                .header("Authorization", "Bearer " + sellerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"listingId\":\"LST-0003\",\"price\":200000}"))
            .andExpect(status().isCreated())
            .andReturn();
        String quoteOfferId = objectMapper.readTree(quoteRes.getResponse().getContentAsString()).get("offerId").asText();

        mockMvc.perform(post("/v1/offers/" + quoteOfferId + "/respond")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"action\":\"ACCEPT\"}"))
            .andExpect(status().isOk());

        MvcResult ordRes = mockMvc.perform(post("/v1/orders")
                .header("Authorization", "Bearer " + buyerToken)
                .header("Idempotency-Key", "idem-p2p-order-001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"offerId\":\"" + quoteOfferId + "\",\"handoverType\":\"P2P\"}"))
            .andExpect(status().isCreated())
            .andReturn();
        String orderId = objectMapper.readTree(ordRes.getResponse().getContentAsString()).get("orderId").asText();

        // Pay via WALLET -> 200 OK
        mockMvc.perform(post("/v1/orders/" + orderId + "/payments")
                .header("Authorization", "Bearer " + buyerToken)
                .header("Idempotency-Key", "idem-p2p-wallet-001")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"method\":\"WALLET\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PAID"));

        // Seller gets QR token -> Buyer scans -> COMPLETED
        MvcResult qrRes = mockMvc.perform(get("/v1/orders/" + orderId + "/handover/qr")
                .header("Authorization", "Bearer " + sellerToken))
            .andExpect(status().isOk())
            .andReturn();
        String qrToken = objectMapper.readTree(qrRes.getResponse().getContentAsString()).get("qrToken").asText();

        mockMvc.perform(post("/v1/orders/" + orderId + "/handover/scan")
                .header("Authorization", "Bearer " + buyerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"qrToken\":\"" + qrToken + "\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("COMPLETED"));

        // Wallet summary & transactions
        mockMvc.perform(get("/v1/wallet").header("Authorization", "Bearer " + sellerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.availableBalance").isNumber());
        mockMvc.perform(get("/v1/wallet/transactions").header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items").isArray());

        assertThat(timerService.processExpiredOffers(Instant.now().plus(30, ChronoUnit.DAYS))).isGreaterThanOrEqualTo(0);
    }
    @Test
    void uploadRejectsInvalidFilesBeforeTouchingStorage() throws Exception {
        String buyerToken = login("0901000004", "PassBox@2026");

        mockMvc.perform(multipart("/v1/uploads")
                .file(new MockMultipartFile("file", "note.txt", "text/plain", "hello".getBytes()))
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        mockMvc.perform(multipart("/v1/uploads")
                .file(new MockMultipartFile("file", "empty.png", "image/png", new byte[0]))
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        byte[] tooBig = new byte[5 * 1024 * 1024 + 1];
        mockMvc.perform(multipart("/v1/uploads")
                .file(new MockMultipartFile("file", "big.png", "image/png", tooBig))
                .header("Authorization", "Bearer " + buyerToken))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

}
