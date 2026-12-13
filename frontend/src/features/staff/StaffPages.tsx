import { useState } from 'react';
import { api, unwrap } from '@/shared/api/client';
import { useSession } from '@/shared/api/session';
import { Input } from '@/shared/ui/Field';
import { useStoredApplication } from '@/features/partner/application';
import { StaffManager } from './StaffManager';

/** /hub/partner/staff (UC26): đối tác tạo và khóa nhân viên của Hub mình sở hữu. */
export function PartnerStaffPage() {
  const session = useSession();
  const app = useStoredApplication(session?.user.userId ?? '');
  const [hubId, setHubId] = useState(app?.hubId ?? '');
  const id = hubId.trim();
  return (
    <StaffManager
      title="Nhân viên Hub"
      noun="nhân viên"
      scope={`hub.${id}`}
      disabledReason={id ? null : 'Nhập mã Hub trước khi tạo hoặc khóa nhân viên.'}
      header={
        <Input
          label="Mã Hub của bạn"
          hint="Mã này có sau khi Admin duyệt hồ sơ Trạm."
          value={hubId}
          onChange={(e) => setHubId(e.target.value)}
        />
      }
      create={(v) =>
        unwrap(api.POST('/partner/hubs/{id}/staff', { params: { path: { id } }, body: v }))
      }
      deactivate={(userId) =>
        unwrap(
          api.DELETE('/partner/hubs/{id}/staff', { params: { path: { id }, query: { userId } } }),
        )
      }
    />
  );
}

/** /admin/arbitrators (UC26): Admin tạo và khóa trọng tài. */
export function ArbitratorsPage() {
  return (
    <StaffManager
      title="Quản lý trọng tài"
      noun="trọng tài"
      scope="arbitrators"
      create={(v) => unwrap(api.POST('/admin/arbitrators', { body: v }))}
      deactivate={(userId) =>
        unwrap(api.DELETE('/admin/arbitrators', { params: { query: { userId } } }))
      }
    />
  );
}
