import type { Entry, EntryTextField } from '../../lib/resume/types';

interface EntryEditorProps {
  entry: Entry;
  bulleted: boolean;
  onFieldChange: (field: EntryTextField, value: string) => void;
  onBulletsChange: (text: string) => void;
  onRemove: () => void;
}

const FIELD_LABELS: Record<EntryTextField, string> = {
  title: 'Title',
  subtitle: 'Role / detail',
  meta: 'Dates & place',
};

export function EntryEditor({ entry, bulleted, onFieldChange, onBulletsChange, onRemove }: EntryEditorProps) {
  const fields: EntryTextField[] = ['title', 'subtitle', 'meta'];
  return (
    <fieldset className="entry">
      <legend className="visually-hidden">{entry.title || 'Untitled entry'}</legend>
      <div className="entry-fields">
        {fields.map((field) => (
          <label key={field} className={`field field-${field}`}>
            <span className="field-label">{FIELD_LABELS[field]}</span>
            <input value={entry[field]} onChange={(e) => onFieldChange(field, e.target.value)} />
          </label>
        ))}
      </div>
      <label className="field">
        <span className="field-label">{bulleted ? 'Bullets — one per line' : 'Lines — one per line'}</span>
        <textarea
          rows={Math.max(2, entry.bullets.length + 1)}
          value={entry.bullets.join('\n')}
          onChange={(e) => onBulletsChange(e.target.value)}
        />
      </label>
      <button type="button" className="btn-quiet entry-remove" onClick={onRemove}>
        Remove
      </button>
    </fieldset>
  );
}
