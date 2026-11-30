// Change Password (header menu > Change Password). The account is the
// logged-in session - the backend takes the email from the auth token, so
// the page only asks for the current + new password. Same page as the CRM
// (murphy_frontend) - both apps hit the one shared /api/profile endpoint.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Form, Input, Typography, message } from 'antd';
import { CheckCircleFilled, LockOutlined, MinusCircleOutlined } from '@ant-design/icons';
import api from '../api/index';

const { Text } = Typography;

const BRAND = '#0398F2';
const BRAND_SOFT = '#E7F2FA';
const LINE = '#E1E6DF';
const INK_MUTED = '#5C6B70';
const INK_FAINT = '#8B979A';
const GOOD = '#1F9254';

// Same policy the old page enforced via a single regex, split out so each
// rule can be ticked off live as the user types.
const PASSWORD_RULES = [
  { key: 'length', label: 'At least 10 characters', test: (v) => v.length >= 10 },
  { key: 'upper', label: 'One uppercase letter (A-Z)', test: (v) => /[A-Z]/.test(v) },
  { key: 'lower', label: 'One lowercase letter (a-z)', test: (v) => /[a-z]/.test(v) },
  { key: 'digit', label: 'One number (0-9)', test: (v) => /[0-9]/.test(v) },
  { key: 'special', label: 'One special character (!@#$%…)', test: (v) => /[!@#$%^&*(),.?":{}|<>]/.test(v) }
];

function getEmailFromToken() {
  const token = localStorage.getItem('authToken');
  if (!token) return null;
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json)?.email || null;
  } catch {
    return null;
  }
}

export default function ChangePasswordPage() {
  const [form] = Form.useForm();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const newPassword = Form.useWatch('newPassword', form) || '';
  const email = useMemo(getEmailFromToken, []);

  const ruleState = PASSWORD_RULES.map((r) => ({ ...r, ok: r.test(newPassword) }));
  const allRulesOk = ruleState.every((r) => r.ok);

  const handleSubmit = async (values) => {
    setSaving(true);
    try {
      const res = await api.post('/api/profile/change-password', {
        oldPassword: values.oldPassword,
        newPassword: values.newPassword
      });
      message.success(res.data?.message || 'Password changed successfully');
      form.resetFields();
      // HRMS has no profile page to land on, so go back to wherever they were.
      navigate(-1);
    } catch (err) {
      message.error(err.response?.data?.message || err.response?.data?.error || 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100%', padding: '32px 16px', display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          background: '#fff',
          border: `1px solid ${LINE}`,
          borderRadius: 10,
          boxShadow: '0 1px 2px rgba(22,34,43,0.04), 0 8px 24px -12px rgba(22,34,43,0.12)',
          padding: '28px 28px 24px'
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: BRAND_SOFT,
              color: BRAND,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 20,
              flexShrink: 0
            }}
          >
            <LockOutlined />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.2 }}>Change Password</div>
            <div style={{ color: INK_MUTED, fontSize: 13, marginTop: 3 }}>
              Choose a strong password you don&apos;t use anywhere else.
            </div>
          </div>
        </div>

        {/* Account (read-only) */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 12px',
            background: '#FAFAF8',
            border: `1px solid ${LINE}`,
            borderRadius: 8,
            marginBottom: 20,
            fontSize: 12.5
          }}
        >
          <span style={{ color: INK_FAINT, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', alignSelf: 'center' }}>
            Account
          </span>
          <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontWeight: 600, wordBreak: 'break-all', textAlign: 'right' }}>
            {email || '—'}
          </span>
        </div>

        <Form form={form} layout="vertical" requiredMark={false} onFinish={handleSubmit} autoComplete="off">
          <Form.Item
            name="oldPassword"
            label="Current password"
            rules={[{ required: true, message: 'Enter your current password' }]}
          >
            <Input.Password size="large" placeholder="Current password" autoComplete="current-password" />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="New password"
            rules={[
              { required: true, message: 'Enter a new password' },
              {
                validator: (_, v) =>
                  !v || PASSWORD_RULES.every((r) => r.test(v)) ? Promise.resolve() : Promise.reject(new Error('Password does not meet all the requirements below'))
              },
              ({ getFieldValue }) => ({
                validator: (_, v) =>
                  v && v === getFieldValue('oldPassword') ? Promise.reject(new Error('New password must be different from the current one')) : Promise.resolve()
              })
            ]}
          >
            <Input.Password size="large" placeholder="New password" autoComplete="new-password" />
          </Form.Item>

          {/* Live requirement checklist */}
          <div style={{ margin: '-8px 0 18px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '4px 12px' }}>
            {ruleState.map((r) => (
              <div key={r.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: r.ok ? GOOD : INK_FAINT }}>
                {r.ok ? <CheckCircleFilled /> : <MinusCircleOutlined />}
                <span>{r.label}</span>
              </div>
            ))}
          </div>

          <Form.Item
            name="confirmPassword"
            label="Confirm new password"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Confirm your new password' },
              ({ getFieldValue }) => ({
                validator: (_, v) => (!v || getFieldValue('newPassword') === v ? Promise.resolve() : Promise.reject(new Error('Passwords do not match')))
              })
            ]}
          >
            <Input.Password size="large" placeholder="Re-enter new password" autoComplete="new-password" />
          </Form.Item>

          <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
            <Button size="large" onClick={() => navigate(-1)} disabled={saving}>
              Cancel
            </Button>
            <Button type="primary" size="large" htmlType="submit" loading={saving} disabled={!allRulesOk} style={{ flex: 1 }}>
              Update password
            </Button>
          </div>
        </Form>

        <Text type="secondary" style={{ display: 'block', fontSize: 11.5, marginTop: 16, textAlign: 'center' }}>
          Forgot your current password? Log out and use <b>Forgot password</b> on the login page.
        </Text>
      </div>
    </div>
  );
}
