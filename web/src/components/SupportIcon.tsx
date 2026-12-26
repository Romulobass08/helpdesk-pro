export function SupportIcon({ name }: { name: 'tickets' | 'waiting' | 'work' | 'done' | 'priority' }) {
  const paths = {
    tickets: 'M3 5h18v12h-6l-4 4v-4H3z',
    waiting: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    work: 'M4 12a8 8 0 0 1 16 0v5h-4v-6h4M4 11h4v6H4z',
    done: 'm5 12 4 4 10-10',
    priority: 'M12 7v6m0 4h.01M3 19l9-16 9 16z',
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}
