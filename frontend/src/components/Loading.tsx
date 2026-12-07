export default function Loading({ text = 'Carregando...' }: { text?: string }) {
  return (
    <div className="loading-wrap">
      <div className="spinner" aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}
