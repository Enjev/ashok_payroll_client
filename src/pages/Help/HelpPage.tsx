import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Alert, Breadcrumb, Card, Col, Empty, Input, Menu, Row, Spin, Typography } from "antd";
import { HomeOutlined, SearchOutlined } from "@ant-design/icons";
import SimpleMarkdown, { extractHeadings } from "../../components/help/SimpleMarkdown";
import { useAuth } from "../../route/AppContext";
import { isSupport } from "../../utils/account";

const { Title, Text } = Typography;

interface Topic { slug: string; title: string; summary: string; file: string; audience?: "support" }

const base = `${process.env.PUBLIC_URL || ""}/docs`;

/** One fetch per file for the whole session; the guide is small. */
const cache = new Map<string, Promise<string>>();
const loadText = (file: string): Promise<string> => {
  if (!cache.has(file)) {
    cache.set(file, fetch(`${base}/${file}`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${file}`);
      return r.text();
    }).catch((e) => { cache.delete(file); throw e; }));
  }
  return cache.get(file)!;
};

const HelpPage: React.FC = () => {
  const { topic } = useParams<{ topic?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [allTopics, setAllTopics] = useState<Topic[] | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [allText, setAllText] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch(`${base}/manifest.json`).then((r) => r.json()).then(setAllTopics)
      .catch(() => setError("The guide could not be loaded. Please try again later."));
  }, []);

  /** Topics marked for support are not shown to anyone else, in the menu, search or by link. */
  const topics = useMemo(
    () => allTopics && allTopics.filter((t) => t.audience !== "support" || isSupport(user)),
    [allTopics, user],
  );

  const current = useMemo(
    () => topics?.find((t) => t.slug === topic) ?? topics?.[0] ?? null,
    [topics, topic],
  );

  useEffect(() => {
    if (!current) return;
    setText(null);
    loadText(current.file).then(setText).catch(() => setError("This page of the guide could not be loaded."));
    window.scrollTo({ top: 0 });
  }, [current]);

  // Search covers the text of every topic, so load them all the first time someone types.
  useEffect(() => {
    if (!topics || query.trim().length < 2 || Object.keys(allText).length === topics.length) return;
    Promise.all(topics.map((t) => loadText(t.file).then((x) => [t.slug, x] as const).catch(() => [t.slug, ""] as const)))
      .then((pairs) => setAllText(Object.fromEntries(pairs)));
  }, [query, topics, allText]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!topics || q.length < 2) return null;
    return topics.map((t) => {
      const body = allText[t.slug] || "";
      const inTitle = t.title.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q);
      const idx = body.toLowerCase().indexOf(q);
      if (!inTitle && idx < 0) return null;
      const snippet = idx >= 0 ? body.slice(Math.max(0, idx - 60), idx + 120).replace(/\s+/g, " ").replace(/[#*`>|]/g, "") : t.summary;
      return { topic: t, snippet };
    }).filter((x): x is { topic: Topic; snippet: string } => !!x);
  }, [query, topics, allText]);

  const headings = useMemo(() => (text ? extractHeadings(text) : []), [text]);

  const go = useCallback((slug: string) => { setQuery(""); navigate(`/help/${slug}`); }, [navigate]);

  if (error) return <div style={{ padding: 16 }}><Alert type="error" showIcon message={error} /></div>;
  if (!topics) return <div style={{ padding: 48, textAlign: "center" }}><Spin /></div>;

  return (
    <div style={{ padding: 16 }}>
      <Breadcrumb style={{ marginBottom: 12 }} items={[{ title: <Link to="/"><HomeOutlined /></Link> }, { title: "Guide" }]} />
      <Title level={3} style={{ marginTop: 0 }}>Payroll guide</Title>
      <Row gutter={16}>
        <Col xs={24} md={7} lg={6}>
          <Card size="small" styles={{ body: { padding: 8 } }}>
            <Input allowClear prefix={<SearchOutlined />} placeholder="Search the guide" value={query}
              onChange={(e) => setQuery(e.target.value)} style={{ marginBottom: 8 }} />
            <Menu mode="inline" selectedKeys={current ? [current.slug] : []} style={{ border: 0 }}
              onClick={({ key }) => go(String(key))}
              items={topics.map((t) => ({ key: t.slug, label: t.title }))} />
          </Card>
        </Col>
        <Col xs={24} md={17} lg={18}>
          <Card>
            {results ? (
              results.length === 0 ? <Empty description={`Nothing found for "${query}"`} /> : (
                <>
                  <Text type="secondary">{results.length} topic(s) mention "{query}"</Text>
                  {results.map(({ topic: t, snippet }) => (
                    <div key={t.slug} style={{ marginTop: 16 }}>
                      <a onClick={() => go(t.slug)}><b>{t.title}</b></a>
                      <div><Text type="secondary">...{snippet}...</Text></div>
                    </div>
                  ))}
                </>
              )
            ) : text === null ? (
              <div style={{ padding: 48, textAlign: "center" }}><Spin /></div>
            ) : (
              <Row gutter={24}>
                <Col xs={24} xl={headings.length > 2 ? 18 : 24}><SimpleMarkdown source={text} /></Col>
                {headings.length > 2 && (
                  <Col xs={0} xl={6}>
                    <div style={{ position: "sticky", top: 16 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>ON THIS PAGE</Text>
                      {headings.map((h) => (
                        <div key={h.id} style={{ paddingLeft: h.level === 3 ? 12 : 0, margin: "6px 0", fontSize: 13 }}>
                          <a href={`#${h.id}`} onClick={(e) => { e.preventDefault(); document.getElementById(h.id)?.scrollIntoView({ behavior: "smooth" }); }}>{h.text}</a>
                        </div>
                      ))}
                    </div>
                  </Col>
                )}
              </Row>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default HelpPage;
