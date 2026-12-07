import { useEffect, useState, type FormEvent } from 'react'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { getApiErrorMessage } from '../../utils/format'
import Loading from '../../components/Loading'

export default function ConfiguracoesAdmin() {
  const { push } = useToast()
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [form, setForm] = useState({ endereco: '', whatsapp: '', instagram: '', googleMapsUrl: '' })
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  useEffect(() => {
    adminApi.configuracoes()
      .then((c) => setForm({
        endereco: (c.endereco as string) ?? '',
        whatsapp: (c.whatsapp as string) ?? '',
        instagram: (c.instagram as string) ?? '',
        googleMapsUrl: (c.googleMapsUrl as string) ?? '',
      }))
      .catch((e) => setErro(getApiErrorMessage(e)))
      .finally(() => setLoading(false))
  }, [])

  const salvar = async (e: FormEvent) => {
    e.preventDefault(); setSalvando(true)
    try {
      await adminApi.atualizarConfiguracoes(form)
      push('Configurações salvas com sucesso.', 'success')
    } catch (err) { push(getApiErrorMessage(err), 'error') } finally { setSalvando(false) }
  }

  if (loading) return <Loading text="Carregando configurações..." />

  return (
    <div style={{ maxWidth: 640 }}>
      <h1>Configurações</h1>
      <p style={{ color: 'var(--muted)' }}>Dados exibidos na página inicial, no rodapé e na seção de contato. Deixe em branco o que não quiser exibir.</p>
      {erro && <div className="error-box" style={{ marginBottom: '1rem' }}>{erro}</div>}
      <form className="form card" onSubmit={salvar}>
        <div className="field"><label htmlFor="endereco">Endereço</label><input id="endereco" value={form.endereco} onChange={set('endereco')} placeholder="Rua, número, bairro — Piracicaba/SP" /></div>
        <div className="field"><label htmlFor="whatsapp">WhatsApp</label><input id="whatsapp" value={form.whatsapp} onChange={set('whatsapp')} placeholder="(19) 99999-9999" /><p className="hint">Número com DDD; o link de WhatsApp é gerado automaticamente.</p></div>
        <div className="field"><label htmlFor="instagram">Instagram</label><input id="instagram" value={form.instagram} onChange={set('instagram')} placeholder="@rdducorte ou URL completa" /></div>
        <div className="field"><label htmlFor="googleMapsUrl">Google Maps (URL)</label><input id="googleMapsUrl" value={form.googleMapsUrl} onChange={set('googleMapsUrl')} placeholder="https://maps.google.com/..." /></div>
        <button className="btn btn-gold" disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar configurações'}</button>
      </form>
    </div>
  )
}
