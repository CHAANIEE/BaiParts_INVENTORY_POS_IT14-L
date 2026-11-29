import { useRef, useState } from 'react';
import { apiRequest } from '../api/client';

const COLUMNS = [
  'part_code',
  'part_name',
  'brand',
  'category',
  'supplier',
  'branch',
  'unit_cost',
  'selling_price',
  'quantity_on_hand',
  'reorder_level',
];

const EXAMPLE = [
  'P-1001',
  'Brake Pad Front',
  'Honda',
  'Brakes',
  'Example Supplier',
  'Tagum',
  '250.00',
  '350.00',
  '10',
  '5',
];

export default function Import() {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function downloadTemplate() {
    const text = `${COLUMNS.join(',')}\n${EXAMPLE.join(',')}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'baiparts-parts-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  function chooseFile(e) {
    setFile(e.target.files[0] || null);
    setPreview(null);
    setResult(null);
    setError('');
  }

  async function send(action) {
    if (!file) return;
    setError('');
    setBusy(true);
    const body = new FormData();
    body.append('action', action);
    body.append('file', file);

    try {
      const data = await apiRequest('import.php', { method: 'POST', body });
      if (action === 'preview') {
        setPreview(data);
        setResult(null);
      } else {
        setResult(data);
        setPreview(null);
        setFile(null);
        if (inputRef.current) inputRef.current.value = '';
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const shownRows = (result || preview)?.rows || [];

  return (
    <section>
      <div className="page-header">
        <h1>Import Parts</h1>
      </div>

      <div className="card">
        <h2>1. Prepare the CSV file</h2>
        <p className="muted">
          The first row must have these column names: {COLUMNS.join(', ')}. The brand column may be empty.
          Category, supplier, and branch must match existing names exactly. Branch is Tagum or Sawata.
        </p>
        <button type="button" className="secondary" onClick={downloadTemplate}>
          Download template
        </button>
      </div>

      <div className="card">
        <h2>2. Choose the file</h2>
        <input ref={inputRef} type="file" accept=".csv" onChange={chooseFile} />
        <div className="actions" style={{ marginTop: 12 }}>
          <button type="button" className="secondary" disabled={!file || busy} onClick={() => send('preview')}>
            {busy ? 'Checking...' : 'Check file'}
          </button>
          <button
            type="button"
            disabled={!preview || preview.valid === 0 || busy}
            onClick={() => send('import')}
          >
            Import valid rows
          </button>
        </div>
        <p className="muted">Files must be CSV and no larger than 2 MB. You can import up to 1000 rows at a time.</p>
      </div>

      {error && <p className="form-error">{error}</p>}

      {preview && (
        <p className="form-success">
          {preview.valid} valid, {preview.rejected} rejected. Fix rejected rows, then import.
        </p>
      )}
      {result && <p className="form-success">{result.message}. {result.rejected} rejected.</p>}

      {shownRows.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Line</th>
                <th>Code</th>
                <th>Status</th>
                <th>Problems</th>
              </tr>
            </thead>
            <tbody>
              {shownRows.map((r) => (
                <tr key={r.line}>
                  <td>{r.line}</td>
                  <td>{r.part_code}</td>
                  <td>
                    <span className={`badge ${r.status === 'ok' ? 'ok' : 'low'}`}>
                      {r.status === 'ok' ? 'Valid' : 'Rejected'}
                    </span>
                  </td>
                  <td>{r.errors.join('; ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}