import type { EvidenceType } from './hooks';

export const DISPUTE_STATUS_LABEL: Record<string, string> = {
  OPEN: 'Đã mở, chờ trọng tài',
  AWAITING_RETURN: 'Chờ người mua đưa hàng về Hub',
  AWAITING_EVIDENCE: 'Trọng tài yêu cầu bổ sung bằng chứng',
  DECIDED: 'Đã có phán quyết',
  APPEALED: 'Đang kháng nghị',
  CLOSED: 'Đã đóng',
};

export const DECISION_LABEL: Record<string, string> = {
  REFUND_BUYER: 'Hoàn tiền cho người mua',
  RELEASE_SELLER: 'Giải ngân cho người bán',
  PARTIAL_REFUND: 'Hoàn một phần cho người mua',
};

export const PENALIZED_LABEL: Record<string, string> = {
  SELLER: 'Người bán',
  BUYER: 'Người mua',
  HUB: 'Hub',
  NONE: 'Không ai bị phạt',
};

export const EVIDENCE_LABEL: Record<EvidenceType, string> = {
  HUB_REPORT: 'Biên bản Hub',
  CHECKIN_PHOTO: 'Ảnh nhập kho',
  BUYER_VIDEO: 'Video của người mua',
  CHAT_LOG: 'Lịch sử trao đổi',
  PHOTO: 'Ảnh',
};
