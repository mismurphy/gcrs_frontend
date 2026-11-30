import { Link } from 'react-router-dom';
import { Collapse, Space, Typography } from 'antd';
import { FS, FW, G } from './gcrsUi';

import { KPI_GUIDE } from './gcrsGuide';

const { Text } = Typography;

const Row = ({ label, children }) => (
  <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr', gap: 8, padding: '4px 0' }}>
    <Text type="secondary" style={{ fontWeight: FW.bold }}>
      {label}
    </Text>
    <span>{children}</span>
  </div>
);

// "How this works" for one KPI: what it measures, where the numbers come from, and what to do about gaps.
// Shown open at the top of each KPI so nobody has to guess how a screen relates to the rest.
export function KpiGuide({ code }) {
  const g = KPI_GUIDE[code];
  if (!g) return null;
  return (
    <Collapse
      size="small"
      style={{ marginBottom: 12, background: G.chip }}
      defaultActiveKey={['guide']}
      items={[
        {
          key: 'guide',
          label: <Text strong>How this works</Text>,
          children: (
            <>
              <Row label="What it measures">{g.measures}</Row>
              <Row label="Where the numbers come from">{g.from}</Row>
              <Row label="What you need to do">{g.todo}</Row>
              {g.links?.length > 0 && (
                <Row label="Related">
                  <Space wrap size="middle">
                    {g.links.map((l) => (
                      <Link key={l.to} to={l.to}>
                        {l.text} →
                      </Link>
                    ))}
                  </Space>
                </Row>
              )}
            </>
          )
        }
      ]}
    />
  );
}

// A short plain sentence under a screen's title: what this screen is for and what to do on it.
export function PageIntro({ children }) {
  return (
    <Text style={{ display: 'block', marginBottom: 16, maxWidth: 940, color: G.body, fontSize: FS.md, lineHeight: 1.55 }}>{children}</Text>
  );
}
