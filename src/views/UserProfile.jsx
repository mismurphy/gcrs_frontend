import { useEffect, useState } from 'react';
import api from '../api/index';
import { Tag, Typography, Space, Button, message, Spin, Modal, Form, Input } from 'antd';
import { TeamOutlined, CopyOutlined, EyeOutlined, EyeInvisibleOutlined, LockOutlined } from '@ant-design/icons';
import MyScoreHistory from '../components/scoreMaster/MyScoreHistory';
import ProfilePhotoUploader from '../components/profile/ProfilePhotoUploader';

const { Text } = Typography;

// "Spec card" palette - brand blue is the app's own ($brand-color3 in
// src/assets/scss/settings/_color-variables.scss), the amber "glow" is new,
// a deliberate nod to Murphy Lightings' own product (a lit filament) used
// sparingly as a single accent rather than spread across the page.
const INK_MUTED = '#5C6B70';
const INK_FAINT = '#8B979A';
const BRAND = '#0398F2';
const BRAND_SOFT = '#E7F2FA';
const GLOW_LINE = '#D98F22';
const GOOD = '#1F9254';
const GOOD_SOFT = '#E3F4EA';
const LINE = '#E1E6DF';
const LINE_SOFT = '#EDF0EA';
const SURFACE_2 = '#FAFAF8';
const RIGHTS_PREVIEW_COUNT = 4;

// One-time style injection for the handful of things inline styles can't
// do (hover states, the two-column-to-one-column breakpoint) - scoped by
// the mp- prefix so it can't leak into the rest of the app.
const STYLE_TAG_ID = 'murphy-profile-spec-card-styles';
function ensureStyles() {
  // Get-or-create, then always resync textContent - during dev, HMR
  // re-runs this module but leaves the old <style> tag sitting in <head>,
  // so a skip-if-exists guard would silently keep serving stale rules
  // after every edit until a full page reload.
  let style = document.getElementById(STYLE_TAG_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = STYLE_TAG_ID;
    document.head.appendChild(style);
  }
  style.textContent = `
    /* Mirrors .pc-content's own breakpoints (src/assets/scss/themes/layouts/_pc-common.scss)
       so the negative margin below still cancels it exactly at every width. */
    .mp-page { margin: -20px -40px; padding: 32px 40px 60px; }
    @media (max-width: 1024px) { .mp-page { margin: -20px -15px; padding: 24px 15px 48px; } }
    @media (max-width: 575px) { .mp-page { margin: -15px -15px; padding: 20px 15px 36px; } }

    /* Grid/flex items default to min-width:auto (their content's intrinsic
       width), which blocks shrinking below that no matter what wrapping
       rules the content itself has - long unbreakable strings (an email, an
       address) then force the whole row, card and page wider than the
       viewport instead of wrapping. min-width:0 on every direct grid child
       below is what actually lets them shrink and wrap on narrow screens. */
    .mp-grid { display: grid; grid-template-columns: 292px 1fr; gap: 24px; align-items: start; }
    .mp-grid > * { min-width: 0; }
    @media (max-width: 860px) { .mp-grid { grid-template-columns: 1fr; } }

    .mp-identity { position: sticky; top: 24px; }
    @media (max-width: 860px) { .mp-identity { position: static; } }

    .mp-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 0 32px; }
    .mp-two-col > * { min-width: 0; }
    /* Columns follow the card's own width, not the viewport's - next to the
       292px identity plate (or with devtools open) the card can be narrow on a
       wide screen, and two columns of 140px labels left the values ~30px wide,
       wrapping one character per line. */
    .mp-section { container-type: inline-size; }
    @container (max-width: 640px) { .mp-two-col { grid-template-columns: 1fr; } }

    .mp-spec-row { display: grid; grid-template-columns: 140px minmax(0, 1fr); gap: 16px; padding: 11px 0; border-bottom: 1px solid ${LINE_SOFT}; }
    .mp-spec-row > * { min-width: 0; }
    @container (max-width: 360px) { .mp-spec-row { grid-template-columns: 1fr; gap: 4px; } }

    .mp-role-row { display: grid; grid-template-columns: 1fr 1.4fr auto; gap: 20px; padding: 16px 0; border-bottom: 1px solid ${LINE_SOFT}; align-items: start; }
    .mp-role-row > * { min-width: 0; }
    .mp-role-row:last-child { border-bottom: none; }
    @media (max-width: 720px) { .mp-role-row { grid-template-columns: 1fr; } }

    .mp-role-meta { text-align: right; min-width: 190px; }
    @media (max-width: 720px) { .mp-role-meta { text-align: left; min-width: 0; } }

    .mp-icon-btn:hover { background: ${LINE_SOFT} !important; }
    .mp-more-tag:hover { filter: brightness(0.97); }
  `;
}

// Decode JWT
function getUserIdFromToken() {
  const token = localStorage.getItem('authToken');
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload).id;
  } catch (error) {
    console.error('Failed to decode token:', error);
    return null;
  }
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function initialsOf(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
}

const eyebrowStyle = { fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: BRAND };
const kStyle = { color: INK_FAINT, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' };

// A labeled fact - "Email: sales@murphy..." - not a form field, so no
// input chrome, just a two-line stack matching the spec-sheet rhythm below.
function SpecRow({ label, value, mono }) {
  return (
    <div className="mp-spec-row">
      <div style={{ ...kStyle, paddingTop: 2 }}>{label}</div>
      <div style={{ fontSize: 13.5, fontFamily: mono ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' : undefined, overflowWrap: 'anywhere' }}>
        {value || '—'}
      </div>
    </div>
  );
}

function SectionCard({ eyebrow, description, children, style }) {
  return (
    <div
      className="mp-section"
      style={{
        background: '#fff',
        border: `1px solid ${LINE}`,
        borderRadius: 10,
        boxShadow: '0 1px 2px rgba(22,34,43,0.04), 0 8px 24px -12px rgba(22,34,43,0.12)',
        padding: '22px 24px 20px',
        marginBottom: 20,
        ...style
      }}
    >
      <div style={eyebrowStyle}>{eyebrow}</div>
      {description && <Text type="secondary" style={{ fontSize: 12.5, display: 'block', margin: '4px 0 16px', maxWidth: '62ch' }}>{description}</Text>}
      <hr style={{ border: 'none', borderTop: `1px solid ${LINE_SOFT}`, margin: description ? 0 : '12px 0 16px' }} />
      <div style={{ marginTop: 16 }}>{children}</div>
    </div>
  );
}

// Rights as a tag list with the same "+N more / Show less" preview pattern
// used in Delegation Management - a delegation can carry 200+ rights, and
// rendering every tag unwrapped blows the row height out.
function RightsList({ rights }) {
  const [expanded, setExpanded] = useState(false);
  const list = rights || [];
  const visible = expanded ? list : list.slice(0, RIGHTS_PREVIEW_COUNT);
  const hiddenCount = list.length - visible.length;
  const tagStyle = { fontSize: 11, padding: '3px 8px', borderRadius: 5, background: SURFACE_2, border: `1px solid ${LINE}`, color: INK_MUTED, margin: 0 };
  return (
    <Space size={[6, 6]} wrap>
      {visible.map((r) => (
        <Tag key={r.id} style={tagStyle}>{r.name}</Tag>
      ))}
      {hiddenCount > 0 && (
        <Tag
          className="mp-more-tag"
          style={{ ...tagStyle, background: BRAND_SOFT, borderColor: 'transparent', color: BRAND, fontWeight: 700, cursor: 'pointer' }}
          onClick={() => setExpanded(true)}
        >
          +{hiddenCount} more
        </Tag>
      )}
      {expanded && list.length > RIGHTS_PREVIEW_COUNT && (
        <Tag style={{ ...tagStyle, cursor: 'pointer' }} onClick={() => setExpanded(false)}>
          Show less
        </Tag>
      )}
    </Space>
  );
}

function StatusPill({ status }) {
  const isActive = status === 'active';
  const color = isActive ? GOOD : INK_FAINT;
  const bg = isActive ? GOOD_SOFT : SURFACE_2;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 100, background: bg, color, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.03em', textTransform: 'uppercase' }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'currentColor' }} />
      {status}
    </span>
  );
}

// One delegation, as a row: who + relationship, rights, and (when
// `credential` is passed - only true on My Delegate Roles, never on the
// read-only Delegated Access list) the login for that identity, password
// masked by default with a reveal toggle instead of shown in the clear.
function RoleRow({ name, relationshipLabel, rights, status, validTo, credential }) {
  const [revealed, setRevealed] = useState(false);

  const copyCredential = () => {
    if (!credential?.password) {
      message.warning('No saved password for this login - ask admin/HR to reissue it.');
      return;
    }
    navigator.clipboard?.writeText(`Login: ${credential.email}\nPassword: ${credential.password}`);
    message.success('Credentials copied to clipboard');
  };

  return (
    <div className="mp-role-row">
      <div>
        <div style={{ fontWeight: 700, fontSize: 13.5 }}>{name}</div>
        {relationshipLabel && (
          <span style={{ display: 'inline-block', marginTop: 6, padding: '2px 8px', borderRadius: 5, background: SURFACE_2, border: `1px solid ${LINE}`, fontSize: 10.5, fontWeight: 700, letterSpacing: '0.03em', textTransform: 'uppercase', color: INK_MUTED }}>
            {relationshipLabel}
          </span>
        )}
      </div>

      <RightsList rights={rights} />

      <div className="mp-role-meta">
        <StatusPill status={status} />
        <span style={{ display: 'block', color: INK_FAINT, fontSize: 11.5, marginTop: 6 }}>
          {validTo ? `Until ${formatDate(validTo)}` : 'Indefinite'}
        </span>

        {credential && (
          <div style={{ marginTop: 12, textAlign: 'left', background: SURFACE_2, border: `1px solid ${LINE}`, borderRadius: 7, padding: '8px 10px' }}>
            <div style={{ fontSize: 11, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', wordBreak: 'break-all' }}>
              {credential.email}
            </div>
            {credential.password ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                <Text style={{ fontSize: 11.5, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}>
                  {revealed ? credential.password : '•'.repeat(Math.max(credential.password.length, 8))}
                </Text>
                <Button
                  className="mp-icon-btn"
                  size="small"
                  type="text"
                  icon={revealed ? <EyeInvisibleOutlined style={{ fontSize: 12 }} /> : <EyeOutlined style={{ fontSize: 12 }} />}
                  onClick={() => setRevealed((v) => !v)}
                  title={revealed ? 'Hide password' : 'Show password'}
                />
                <Button className="mp-icon-btn" size="small" type="text" icon={<CopyOutlined style={{ fontSize: 12 }} />} onClick={copyCredential} title="Copy credentials" />
              </div>
            ) : (
              <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 6 }}>
                No saved password - ask admin/HR to reissue it
              </Text>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyState({ children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 16px', border: `1px dashed ${LINE}`, borderRadius: 8, color: INK_FAINT, fontSize: 12.5, background: SURFACE_2 }}>
      <TeamOutlined style={{ opacity: 0.6 }} />
      {children}
    </div>
  );
}

// Read-only: people currently granted delegated access to act on this
// employee's behalf (e.g. an Executive Assistant). Granting/editing/revoking
// is admin/HR-only, done elsewhere - see GET /api/delegations/for-me.
function DelegatedAccessSection() {
  const [delegations, setDelegations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/delegations/for-me')
      .then((res) => setDelegations(res.data?.data || []))
      .catch(() => setDelegations([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <SectionCard
      eyebrow="Delegated Access"
      description="People currently granted delegated access to act on your behalf. Granted, edited, and revoked by admin/HR."
    >
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
          <Spin />
        </div>
      ) : delegations.length === 0 ? (
        <EmptyState>Nobody currently has delegated access to your account.</EmptyState>
      ) : (
        delegations.map((d) => (
          <RoleRow
            key={d.id}
            name={d.delegatePerson?.name || d.delegateUser?.name || '—'}
            relationshipLabel={d.relationship_label || 'Delegate'}
            rights={d.delegateRole?.rights}
            status={d.status}
            validTo={d.valid_to}
          />
        ))
      )}
    </SectionCard>
  );
}

// Self-view: delegate identities created FOR this employee (they're the real
// person behind the login) - who they're acting for, what rights they hold,
// and their login credential for that identity. Safe to show credentials
// here since it's the delegate person looking up their own login, on their
// own profile - see GET /api/delegations/held-by-me.
function MyDelegateRolesSection() {
  const [delegations, setDelegations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/delegations/held-by-me')
      .then((res) => setDelegations(res.data?.data || []))
      .catch(() => setDelegations([]))
      .finally(() => setLoading(false));
  }, []);

  if (!loading && delegations.length === 0) return null;

  return (
    <SectionCard
      eyebrow="My Delegate Roles"
      description="Accounts you were made a delegate for (e.g. Executive Assistant), with the rights and login for each."
      style={{ marginBottom: 0 }}
    >
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
          <Spin />
        </div>
      ) : (
        delegations.map((d) => (
          <RoleRow
            key={d.id}
            name={d.principal?.name || '—'}
            relationshipLabel={d.relationship_label || 'Delegate'}
            rights={d.delegateRole?.rights}
            status={d.status}
            validTo={d.valid_to}
            credential={d.status === 'active' ? { email: d.delegateUser?.email, password: d.temp_password_plain || null } : null}
          />
        ))
      )}
    </SectionCard>
  );
}

// Self-service - POST /api/profile/change-password requires the current
// password (see profileController.changePassword), unlike the OTP-based
// /api/auth/reset-password flow on the login page for locked-out users.
// This is the right one here since the visitor is already authenticated.
function ChangePasswordButton({ email }) {
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    setSaving(true);
    try {
      await api.post('/api/profile/change-password', {
        email,
        oldPassword: values.oldPassword,
        newPassword: values.newPassword
      });
      message.success('Password changed successfully');
      setOpen(false);
      form.resetFields();
    } catch (err) {
      message.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button block icon={<LockOutlined />} onClick={() => setOpen(true)} style={{ marginTop: 16 }}>
        Change Password
      </Button>
      <Modal
        title="Change Password"
        open={open}
        onCancel={() => {
          setOpen(false);
          form.resetFields();
        }}
        onOk={handleSubmit}
        confirmLoading={saving}
        okText="Change Password"
        destroyOnClose
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="oldPassword" label="Current Password" rules={[{ required: true, message: 'Enter your current password' }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item name="newPassword" label="New Password" rules={[{ required: true, min: 6, message: 'At least 6 characters' }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Confirm New Password"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Confirm your new password' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) return Promise.resolve();
                  return Promise.reject(new Error('Passwords do not match'));
                }
              })
            ]}
          >
            <Input.Password autoComplete="new-password" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

export default function UserProfilePage() {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const userId = getUserIdFromToken();

  useEffect(() => {
    ensureStyles();
  }, []);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }
    api
      .get(`/api/employees/user/${userId}`)
      .then((res) => setEmployee(res.data))
      .catch((err) => console.error('Failed to fetch employee:', err))
      .finally(() => setLoading(false));
  }, [userId]);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}>
        <Spin size="large" />
      </div>
    );
  }
  if (!employee) {
    return (
      <div style={{ textAlign: 'center', padding: 64 }}>
        <Text type="secondary">No employee data found.</Text>
      </div>
    );
  }

  const isActive = employee.activeYN === 'Y';
  // designation arrives as an association object ({ name }) - older payloads
  // sent a plain string, so accept both rather than rendering the object.
  const designationName = typeof employee.designation === 'string' ? employee.designation : employee.designation?.name;

  return (
    <div className="mp-page" style={{ background: '#F5F6F2', minHeight: '100%' }}>
      <div className="mp-grid">
          {/* Identity plate */}
          <aside
            className="mp-identity"
            style={{
              background: '#fff',
              border: `1px solid ${LINE}`,
              borderRadius: 10,
              boxShadow: '0 1px 2px rgba(22,34,43,0.04), 0 8px 24px -12px rgba(22,34,43,0.12)',
              padding: '28px 24px 24px'
            }}
          >
            <ProfilePhotoUploader
              profileImage={employee.profile_image}
              initials={initialsOf(employee.name)}
              onChange={(profile_image) => setEmployee((prev) => ({ ...prev, profile_image }))}
              size={84}
              avatarStyle={{
                fontSize: 28,
                fontWeight: 800,
                fontFamily: 'inherit',
                backgroundColor: BRAND_SOFT,
                color: BRAND,
                boxShadow: `0 0 0 3px #fff, 0 0 0 5px ${GLOW_LINE}`
              }}
            />
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 14 }}>{employee.name}</div>
            <div style={{ color: INK_MUTED, fontSize: 13, marginTop: 3 }}>
              {designationName || 'Employee'}
              {employee.department?.name ? ` · ${employee.department.name}` : ''}
            </div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                marginTop: 12,
                padding: '4px 10px 4px 8px',
                borderRadius: 100,
                background: isActive ? GOOD_SOFT : SURFACE_2,
                color: isActive ? GOOD : INK_FAINT,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.04em',
                textTransform: 'uppercase'
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
              {isActive ? 'Active' : 'Inactive'}
            </div>

            <div style={{ marginTop: 20, paddingTop: 18, borderTop: `1px solid ${LINE_SOFT}`, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12.5 }}>
                <span style={{ ...kStyle, flexShrink: 0 }}>Employee ID</span>
                <span style={{ fontWeight: 600, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', minWidth: 0, textAlign: 'right', wordBreak: 'break-word' }}>
                  {employee.emp_id || '—'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 12.5 }}>
                <span style={{ ...kStyle, flexShrink: 0 }}>Department</span>
                <span style={{ fontWeight: 600, textAlign: 'right', minWidth: 0, wordBreak: 'break-word' }}>{employee.department?.name || '—'}</span>
              </div>
            </div>

            <ChangePasswordButton email={employee.registered_email} />
          </aside>

          {/* Content column */}
          <div>
            <SectionCard eyebrow="Contact Information">
              <div className="mp-two-col">
                <div>
                  <SpecRow label="Email" value={employee.registered_email} mono />
                  <SpecRow label="Phone" value={employee.phone_number} mono />
                </div>
                <div>
                  <SpecRow label="Address" value={employee.address} />
                </div>
              </div>
            </SectionCard>

            <SectionCard eyebrow="Employment Details">
              <div className="mp-two-col">
                <div>
                  <SpecRow label="Department" value={employee.department?.name} />
                  <SpecRow label="Designation" value={designationName} />
                </div>
                <div>
                  <SpecRow label="Date of Joining" value={formatDate(employee.doj)} mono />
                </div>
              </div>
            </SectionCard>

            <SectionCard eyebrow="My Score" description="Your score for the selected period, all-time score, weekly history and the late / delayed / pending tasks behind it.">
              <MyScoreHistory />
            </SectionCard>

            <DelegatedAccessSection />
            <MyDelegateRolesSection />
          </div>
      </div>
    </div>
  );
}
