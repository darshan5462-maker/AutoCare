import { useEffect, useState } from 'react';
import { Database, RefreshCw, Play, Layers, Code2 } from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import ErrorState from '../../components/ErrorState';

export default function NoSqlDemoPage() {
  const [demo, setDemo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('aggregations');

  const fetchDemo = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/reports/nosql-demo');
      setDemo(data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDemo();
  }, []);

  if (loading) return <Skeleton className="h-[520px]" />;
  if (error) return <ErrorState message={error} onRetry={fetchDemo} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="MongoDB NoSQL DBMS Demonstration"
        description="Live inspection of aggregation pipelines, embedded subdocument mutations, $expr thresholds, and indexed queries executed against MongoDB."
        actions={
          <Button onClick={fetchDemo}>
            <RefreshCw className="h-4 w-4" /> Re-Execute All Queries Live
          </Button>
        }
      />

      {/* Section Switcher */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'aggregations', label: `Aggregation Pipelines (${demo?.aggregations?.length || 0})` },
          { id: 'queries', label: `Advanced Queries ($or, $expr, $lte) (${demo?.advancedQueries?.length || 0})` },
          { id: 'embedded', label: 'Embedded Documents ($push, $, $pull, arrayFilters)' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === t.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Database className="h-4 w-4" /> {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'aggregations' && (
        <div className="space-y-6">
          {(demo?.aggregations || []).map((item) => (
            <Card key={item.id}>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Play className="h-4 w-4 text-emerald-600" /> {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{item.explanation}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge>Collection: {item.collection}</Badge>
                  {item.operators.map((op) => (
                    <span
                      key={op}
                      className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      {op}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-4 mt-4">
                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold uppercase text-slate-500">
                    <Code2 className="h-3.5 w-3.5" /> Aggregation Pipeline
                  </p>
                  <pre className="max-h-72 overflow-auto rounded-xl bg-slate-900 p-3.5 font-mono text-xs text-emerald-300">
                    {JSON.stringify(item.pipeline, null, 2)}
                  </pre>
                </div>
                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold uppercase text-slate-500">
                    <Layers className="h-3.5 w-3.5" /> Live MongoDB Output ({item.result?.length || 0} docs)
                  </p>
                  <pre className="max-h-72 overflow-auto rounded-xl bg-slate-950 p-3.5 font-mono text-xs text-sky-300">
                    {JSON.stringify(item.result, null, 2)}
                  </pre>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {activeTab === 'queries' && (
        <div className="space-y-6">
          {(demo?.advancedQueries || []).map((q) => (
            <Card key={q.id}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{q.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{q.explanation}</p>
                </div>
                <Badge>Collection: {q.collection}</Badge>
              </div>
              <div className="grid lg:grid-cols-2 gap-4 mt-3">
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase text-slate-500">MongoDB Filter Query</p>
                  <pre className="max-h-72 overflow-auto rounded-xl bg-slate-900 p-3.5 font-mono text-xs text-amber-300">
                    {JSON.stringify(q.query, null, 2)}
                  </pre>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold uppercase text-slate-500">
                    Matched Documents ({q.result?.length || 0})
                  </p>
                  <pre className="max-h-72 overflow-auto rounded-xl bg-slate-950 p-3.5 font-mono text-xs text-sky-300">
                    {JSON.stringify(q.result, null, 2)}
                  </pre>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {activeTab === 'embedded' && demo?.embeddedDocumentDemo && (
        <div className="space-y-6">
          <Card>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {demo.embeddedDocumentDemo.title}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              AutoCare embeds repair tasks, spare parts used, and invoice snapshots directly inside{' '}
              <code className="font-mono text-indigo-600">serviceRecords</code> for atomic single-document reads and fast updates.
            </p>
            <div className="mt-4 grid md:grid-cols-2 gap-3">
              {demo.embeddedDocumentDemo.operations.map((op) => (
                <div
                  key={op.operator}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-indigo-600">{op.operator}</span>
                    <span className="font-mono text-[11px] text-slate-500">{op.endpoint}</span>
                  </div>
                  <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-slate-800 dark:text-slate-200">
                    {op.snippet}
                  </pre>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h4 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
              Live Sample Nested ServiceRecord Document
            </h4>
            <pre className="max-h-96 overflow-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-emerald-300">
              {JSON.stringify(demo.embeddedDocumentDemo.sampleDocument, null, 2)}
            </pre>
          </Card>
        </div>
      )}
    </div>
  );
}
