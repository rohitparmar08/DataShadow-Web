import { classifyField, redactText, scanText, type FieldDescriptor } from '@datashadow/shared';
import { ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { z } from 'zod';
import { CategoryBadge, Card, PageHeader, TextArea, cx } from '../components/ui';
import { HighlightedText } from '../features/apply/NotesInsight';
import { PRESETS, type Preset } from '../features/playground/presets';
import { usePageTitle } from '../lib/usePageTitle';

const formSchema = z.array(
  z.object({
    name: z.string().min(1),
    label: z.string().optional(),
    autocomplete: z.string().optional(),
    inputType: z.string().optional(),
    sample: z.union([z.string(), z.number(), z.boolean()]).optional(),
  }),
);

type FormRows = { descriptor: FieldDescriptor; result: ReturnType<typeof classifyField> }[];

function analyse(kind: Preset['kind'], content: string): { rows?: FormRows; error?: string } {
  if (kind === 'text') return {};
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch (err) {
    return {
      error: `That isn’t valid JSON: ${err instanceof Error ? err.message : 'parse error'}`,
    };
  }
  const parsed = formSchema.safeParse(json);
  if (!parsed.success) {
    return {
      error:
        'Expected an array of fields like { "name": "pan_no", "label": "PAN", "sample": "…" }.',
    };
  }
  return {
    rows: parsed.data.map((f) => {
      const descriptor: FieldDescriptor = {
        name: f.name,
        label: f.label,
        autocomplete: f.autocomplete,
        inputType: f.inputType,
        value: f.sample === undefined ? undefined : String(f.sample),
      };
      return { descriptor, result: classifyField(descriptor) };
    }),
  };
}

export function PlaygroundPage() {
  usePageTitle('Classifier Playground');
  const [presetId, setPresetId] = useState(PRESETS[0]!.id);
  const preset = PRESETS.find((p) => p.id === presetId)!;
  const [content, setContent] = useState(preset.content);
  const { rows, error } = useMemo(() => analyse(preset.kind, content), [preset.kind, content]);
  const spans = useMemo(
    () => (preset.kind === 'text' ? scanText(content) : []),
    [preset.kind, content],
  );

  return (
    <>
      <PageHeader title="Classifier Playground">
        Paste a form definition or any text and see how DataShadow classifies it.
      </PageHeader>
      <p className="mb-4 flex items-center gap-2 rounded-card border border-success/30 bg-success-soft px-4 py-2.5 text-sm text-success">
        <ShieldCheck className="size-4 shrink-0" aria-hidden />
        Runs entirely in your browser. Nothing on this page is sent anywhere.
      </p>
      <div className="grid gap-4">
        <Card className="p-4">
          <div role="radiogroup" aria-label="Preset" className="mb-3 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={p.id === presetId}
                onClick={() => {
                  setPresetId(p.id);
                  setContent(p.content);
                }}
                className={cx(
                  'rounded-[8px] border px-3 py-1.5 text-sm transition-colors duration-150',
                  p.id === presetId
                    ? 'border-primary bg-primary text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label htmlFor="playground-editor" className="sr-only">
            Input
          </label>
          <TextArea
            id="playground-editor"
            spellCheck={false}
            className="min-h-64 font-mono text-xs"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          {error && (
            <p className="mt-2 text-sm text-danger" role="alert">
              {error}
            </p>
          )}
        </Card>

        <Card className="overflow-x-auto" as="div">
          {preset.kind === 'form' && rows && (
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Field</th>
                  <th className="px-4 py-2.5 font-medium">Category · level</th>
                  <th className="px-4 py-2.5 font-medium">Confidence</th>
                  <th className="px-4 py-2.5 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(({ descriptor, result }, i) => (
                  <tr key={`${descriptor.name}-${i}`}>
                    <td className="px-4 py-2.5">
                      <span className="block font-mono text-xs">{descriptor.name}</span>
                      {descriptor.label && (
                        <span className="text-xs text-slate-500">{descriptor.label}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <CategoryBadge category={result.category} level={result.level} />
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {Math.round(result.confidence * 100)}%
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{result.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {preset.kind === 'text' && (
            <div className="space-y-4 p-4 text-sm">
              <div>
                <p className="mb-1 font-medium text-slate-700">
                  {spans.length} item{spans.length === 1 ? '' : 's'} found
                </p>
                <p className="leading-relaxed whitespace-pre-wrap text-slate-800">
                  <HighlightedText text={content} spans={spans} />
                </p>
              </div>
              <div>
                <p className="mb-1 font-medium text-slate-700">Redacted</p>
                <pre className="rounded-[8px] bg-slate-900 p-3 font-mono text-xs whitespace-pre-wrap text-slate-100">
                  {redactText(content, spans)}
                </pre>
              </div>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
