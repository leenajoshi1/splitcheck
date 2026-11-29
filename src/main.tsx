import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { calculate, demo, type Bill } from './bill';
import './style.css';

const storageKey = 'splitcheck.bill.v1';
const dollars = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const nextId = (entries: { id: number }[]) => Math.max(0, ...entries.map(entry => entry.id)) + 1;

function loadBill(): Bill {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const bill = JSON.parse(raw);
      if (Array.isArray(bill.people) && Array.isArray(bill.items) &&
          bill.people.every((p: Bill['people'][number]) => p && typeof p.id === 'number' && typeof p.name === 'string' && typeof p.paid === 'string') &&
          bill.items.every((i: Bill['items'][number]) => i && typeof i.id === 'number' && typeof i.name === 'string' && typeof i.price === 'string' && Array.isArray(i.owners)) &&
          typeof bill.tax === 'string' && typeof bill.tip === 'string') return bill;
    }
  } catch { /* Fall back to the demo when saved data is unavailable. */ }
  return structuredClone(demo);
}

function App() {
  const [bill, setBill] = useState(loadBill);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(bill));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [bill]);

  let result: ReturnType<typeof calculate> | undefined;
  let issue;
  try { result = calculate(bill); }
  catch (error) { issue = error instanceof Error ? error.message : 'Could not calculate the bill.'; }

  return <main>
    <header><div><h1>SplitCheck</h1><p>Split a bill and see who owes whom.</p></div>
      <button onClick={() => {
        if (window.confirm('Replace this bill with the demo bill?')) setBill(structuredClone(demo));
      }}>Load demo bill</button>
    </header>
    {storageError && <p role="status">This browser could not save your bill.</p>}
    <div className="layout">
      <div>
        <section><h2>People & payments</h2><p>Enter what each person paid toward the original bill.</p>
          {bill.people.map((person, index) => <div className="row" key={person.id}>
            <label>Name<input aria-label={`Person ${index + 1} name`} value={person.name} onChange={e => setBill({
              ...bill, people: bill.people.map(p => p.id === person.id ? { ...p, name: e.target.value } : p),
            })}/></label>
            <label>Paid ($)<input aria-label={`Person ${index + 1} paid`} inputMode="decimal" value={person.paid}
              onChange={e => setBill({ ...bill, people: bill.people.map(p => p.id === person.id ? { ...p, paid: e.target.value } : p) })}/></label>
            <button aria-label={`Remove person ${index + 1}`} onClick={() => setBill({
              ...bill, people: bill.people.filter(p => p.id !== person.id),
              items: bill.items.map(item => ({ ...item, owners: item.owners.filter(id => id !== person.id) })),
            })}>Remove</button>
          </div>)}
          <button onClick={() => setBill({ ...bill, people: [...bill.people, { id: nextId(bill.people), name: '', paid: '0' }] })}>Add person</button>
        </section>
        <section><h2>Items</h2>
          {bill.items.map((item, index) => <fieldset key={item.id}>
            <legend>{item.name || `Item ${index + 1}`}</legend>
            <div className="row">
              <label>Item<input value={item.name} onChange={e => setBill({ ...bill, items: bill.items.map(i => i.id === item.id ? { ...i, name: e.target.value } : i) })}/></label>
              <label>Price ($)<input inputMode="decimal" value={item.price} onChange={e => setBill({ ...bill, items: bill.items.map(i => i.id === item.id ? { ...i, price: e.target.value } : i) })}/></label>
              <button aria-label={`Remove item ${index + 1}`} onClick={() => setBill({ ...bill, items: bill.items.filter(i => i.id !== item.id) })}>Remove</button>
            </div>
            <div className="owners"><span>Shared by</span>{bill.people.map((p, personIndex) => <label key={p.id}>
              <input type="checkbox" checked={item.owners.includes(p.id)} onChange={e => setBill({
                ...bill, items: bill.items.map(i => i.id === item.id ? { ...i, owners: e.target.checked ? [...i.owners, p.id] : i.owners.filter(id => id !== p.id) } : i),
              })}/>{p.name || `Person ${personIndex + 1}`}</label>)}</div>
          </fieldset>)}
          <button onClick={() => setBill({ ...bill, items: [...bill.items, { id: nextId(bill.items), name: '', price: '0', owners: [] }] })}>Add item</button>
        </section>
        <section><h2>Tax & tip</h2><div className="row">
          <label>Tax ($)<input inputMode="decimal" value={bill.tax} onChange={e => setBill({ ...bill, tax: e.target.value })}/></label>
          <label>Tip ($)<input inputMode="decimal" value={bill.tip} onChange={e => setBill({ ...bill, tip: e.target.value })}/></label>
        </div></section>
      </div>
      <div>
        <section className="summary"><h2>Bill breakdown</h2>
          {issue && <p role="status">{issue}</p>}
          {result && <>
            <p className="total">{dollars(result.total)}</p>
            <div className="table"><table><thead><tr>{['Person','Subtotal','Tax','Tip','Share','Paid'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
              <tbody>{result.rows.map(row => <tr key={row.id}><th scope="row">{row.name}</th><td>{dollars(row.subtotal)}</td>
                <td>{dollars(row.tax)}</td><td>{dollars(row.tip)}</td><td><strong>{dollars(row.share)}</strong></td><td>{dollars(row.paid)}</td></tr>)}</tbody>
            </table></div>
            {result.rows.map(row => <details key={row.id}><summary>{row.name}’s items</summary><ul>
              {row.items.map(item => <li key={item.id}>{item.name} <strong>{dollars(item.share)}</strong></li>)}
            </ul></details>)}
          </>}
        </section>
        {result && <section><h2>Settle up</h2>
          {result.paid < result.total && <p>{dollars(result.total - result.paid)} of the bill still needs a recorded payment.</p>}
          {result.paid > result.total && <p>Recorded payments exceed the bill by {dollars(result.paid - result.total)}.</p>}
          {result.paid === result.total && (result.transfers.length ? <ul className="transfers">
            {result.transfers.map(t => <li key={`${t.from}-${t.to}`}>
              {result.rows.find(r => r.id === t.from)?.name} pays {result.rows.find(r => r.id === t.to)?.name} <strong>{dollars(t.cents)}</strong>
            </li>)}</ul> : <p>Everyone has covered their share.</p>)}
        </section>}
      </div>
    </div>
  </main>;
}

createRoot(document.getElementById('root')!).render(<App />);
