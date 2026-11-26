import type { Resume } from '../../lib/resume/types';
import {
  addEntry,
  removeEntry,
  setBulletsFromText,
  setContactFromText,
  updateEntryField,
  updateResumeField,
  updateSectionHeading,
} from '../../lib/resume/ops';
import { EntryEditor } from './EntryEditor';

interface ResumeEditorProps {
  resume: Resume;
  onChange: (update: (current: Resume) => Resume) => void;
}

export function ResumeEditor({ resume, onChange }: ResumeEditorProps) {
  return (
    <form className="editor" onSubmit={(e) => e.preventDefault()} aria-label="Resume content">
      <section className="editor-block" aria-labelledby="header-heading">
        <h2 id="header-heading" className="editor-heading">Header</h2>
        <label className="field">
          <span className="field-label">Full name</span>
          <input
            className="input-name"
            value={resume.name}
            onChange={(e) => onChange((r) => updateResumeField(r, 'name', e.target.value))}
          />
        </label>
        <label className="field">
          <span className="field-label">Contact — one per line</span>
          <textarea
            rows={Math.max(2, resume.contact.length)}
            value={resume.contact.join('\n')}
            onChange={(e) => onChange((r) => setContactFromText(r, e.target.value))}
          />
        </label>
      </section>

      {resume.sections.map((section) => (
        <section key={section.id} className="editor-block" aria-label={section.heading || 'Section'}>
          <div className="section-head">
            <input
              className="editor-heading editor-heading-input"
              aria-label="Section heading"
              value={section.heading}
              onChange={(e) => onChange((r) => updateSectionHeading(r, section.id, e.target.value))}
            />
            <span className="column-tag">{section.column === 'main' ? 'Left column' : 'Right column'}</span>
          </div>
          {section.entries.map((entry) => (
            <EntryEditor
              key={entry.id}
              entry={entry}
              bulleted={section.column === 'main'}
              onFieldChange={(field, value) => onChange((r) => updateEntryField(r, section.id, entry.id, field, value))}
              onBulletsChange={(text) => onChange((r) => setBulletsFromText(r, section.id, entry.id, text))}
              onRemove={() => onChange((r) => removeEntry(r, section.id, entry.id))}
            />
          ))}
          <button type="button" className="btn-add" onClick={() => onChange((r) => addEntry(r, section.id))}>
            + Add to {section.heading || 'section'}
          </button>
        </section>
      ))}
    </form>
  );
}
