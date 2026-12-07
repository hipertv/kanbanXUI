import { useEffect, useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'

import {
  Zap,
  Server,
  RefreshCw,
  Loader2
} from 'lucide-react'

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent
} from '@/components/ui/card'

import { Button } from '@/components/ui/button'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog'

import {
  listXuiPanels,
  type XuiPanel
} from '@/services/xui'

import {
  listXuiCommercialPlans,
  formatXuiDuration,
  type XuiCommercialPlan
} from '@/services/xuiPlans'

export default function XuiQuickTest() {

  const [plans, setPlans] =
    useState<XuiCommercialPlan[]>([])

  const [panels, setPanels] =
    useState<XuiPanel[]>([])

  const [loading, setLoading] =
    useState(true)

  const [error, setError] =
    useState('')

  const sequence = useRef(0)

  const generationLock = useRef(false)

  const [trialOpen, setTrialOpen] =
    useState(false)

  const requestKeys = useRef<Record<string, string>>({})

  const [generating, setGenerating] = useState('')

  const [trialNotice, setTrialNotice] = useState('')

  const [trialMessage, setTrialMessage] = useState('')

  const [copied, setCopied] = useState(false)

  function storageKey(planId: string) {

    const owner = pb.authStore.record?.id

    if (!owner) {
      throw new Error('Sessão indisponível.')
    }

    return `xui-quick-trial:${owner}:${planId}`

  }

  async function generateTrial(plan: XuiCommercialPlan) {

    if (generationLock.current) return

    generationLock.current = true

    setTrialOpen(true)

    setGenerating(plan.id)
    setTrialNotice('')
    setTrialMessage('')
    setCopied(false)

    let dispatched = false

    try {

      const availability = await pb.send<{
        success: boolean
        creationEnabled: boolean
        reason?: string
      }>('/backend/v1/xui/quick-trial', {

        method: 'POST',

        requestKey: null,

        body: {

          action: 'availability',

          planId: plan.id

        }

      })

      if (
        availability.success !== true ||
        availability.creationEnabled !== true
      ) {

        setTrialNotice(
          'Servidor aguardando autorização de criação pelo gestor.'
        )

        return

      }

      const key = storageKey(plan.id)

      let requestKey =
        requestKeys.current[plan.id] ||
        localStorage.getItem(key)

      if (!requestKey) {

        requestKey = window.crypto.randomUUID()

        localStorage.setItem(key, requestKey)

      }

      requestKeys.current[plan.id] = requestKey

      dispatched = true

      const result = await pb.send<{
        success: boolean
        creationVerified: boolean
        username: string
        password: string
        expiresAt: number
        connections: number
        planName: string
        panelName: string
        templateText?: string
        dns?: string
        timezone?: string
        planPrice?: number
        packageName?: string
      }>('/backend/v1/xui/quick-trial', {

        method: 'POST',

        requestKey: null,

        body: {

          action: 'create',

          planId: plan.id,

          requestKey

        }

      })

      if (
        result.success !== true ||
        result.creationVerified !== true ||
        !result.username ||
        !result.password ||
        !Number.isInteger(result.expiresAt) ||
        result.expiresAt <= Math.floor(Date.now() / 1000)
      ) {

        throw new Error('CRIACAO_NAO_CONFIRMADA')

      }

      const expiry = new Date(
        result.expiresAt * 1000
      ).toLocaleString('pt-BR', {

        timeZone: result.timezone || 'America/Sao_Paulo'

      })

      const message = [

        'TESTE GERADO COM SUCESSO',

        '',

        `Servidor: ${result.panelName}`,

        `Plano: ${result.planName}`,

        `Usuário: ${result.username}`,

        `Senha: ${result.password}`,

        `Vencimento: ${expiry}`,

        `Conexões: ${result.connections}`

      ].join('\n')

      const dns = result.dns || ''

      const variables: Record<string, string> = {

        username: result.username,

        password: result.password,

        package: result.packageName || result.planName,

        expires_at: expiry,

        connections: String(result.connections),

        dns,

        dns_host: dns.replace(/^https?:\/\//i, '').replace(/\/$/, ''),

        plan_price: typeof result.planPrice === 'number'
          ? result.planPrice.toFixed(2).replace('.', ',')
          : ''

      }

      const template = result.templateText?.trim()

      const rendered = template
        ? template.replace(
            /\{([a-zA-Z0-9_]+)\}/g,
            (original, key: string) =>
              Object.prototype.hasOwnProperty.call(
                variables, key
              )
                ? variables[key]
                : original
          )
        : message

      setTrialMessage(rendered)

      setTrialNotice(
        'Teste confirmado diretamente no XUI.'
      )

      localStorage.removeItem(key)

      delete requestKeys.current[plan.id]

    } catch {

      setTrialNotice(

        dispatched

          ? 'Criação não confirmada. Não gere outro teste até verificar o resultado. O identificador original foi preservado.'

          : 'Não foi possível verificar a disponibilidade do servidor.'

      )

    } finally {

      generationLock.current = false

      setGenerating('')

    }

  }

  async function copyTrial() {

    try {

      await navigator.clipboard.writeText(trialMessage)

      setCopied(true)

    } catch {

      setTrialNotice(
        'Não foi possível copiar automaticamente. Selecione os dados e copie manualmente.'
      )

    }

  }

  async function loadPlans() {

    const request = ++sequence.current

    setLoading(true)
    setError('')

    try {

      const [first, servers] = await Promise.all([

        listXuiCommercialPlans(100, 0),

        listXuiPanels()

      ])

      const records = [...first]

      let page = first
      let offset = 100

      while (page.length === 100) {

        if (request !== sequence.current) return

        if (offset >= 10000) {

          throw new Error(
            'Limite de consulta atingido.'
          )

        }

        page = await listXuiCommercialPlans(
          100,
          offset
        )

        records.push(...page)

        offset += 100

      }

      if (request !== sequence.current) return

      const active = records.filter(plan =>

        plan.status === 'active' &&
        plan.isTest &&
        plan.showQuickTest

      )

      active.sort((a, b) =>

        a.sortOrder - b.sortOrder ||
        a.name.localeCompare(b.name, 'pt-BR')

      )

      setPlans(active)
      setPanels(servers)

    } catch {

      if (request !== sequence.current) return

      setPlans([])
      setPanels([])

      setError(
        'Não foi possível carregar os planos de teste.'
      )

    } finally {

      if (request === sequence.current) {

        setLoading(false)

      }

    }

  }

  useEffect(() => {

    void loadPlans()

    return () => {

      ++sequence.current

    }

  }, [])

  const groups = panels.map(panel => ({

    panel,

    plans: plans.filter(
      plan => plan.panelId === panel.id
    )

  })).filter(group => group.plans.length > 0)

  return (

    <Card className="card-hover stagger-in rounded-2xl border-border/70 bg-card">

      <CardHeader className="flex-row items-center justify-between space-y-0 border-b pb-3">

        <CardTitle className="flex items-center gap-2 text-base font-semibold">

          <Zap className="size-5 text-amber-400" />

          Teste Rápido

        </CardTitle>

        <Button

          variant="ghost"

          size="icon"

          disabled={loading}

          aria-label="Atualizar testes"

          onClick={() => void loadPlans()}

        >

          <RefreshCw className={
            `size-4 ${loading ? 'animate-spin' : ''}`
          } />

        </Button>

      </CardHeader>

      <CardContent className="space-y-4 pt-4">

        {loading ? (

          <div className="flex justify-center py-5">

            <Loader2 className="size-5 animate-spin text-primary" />

          </div>

        ) : error ? (

          <p role="alert" className="text-sm text-destructive">

            {error}

          </p>

        ) : groups.length === 0 ? (

          <div className="space-y-3 py-3 text-center">

            <p className="text-sm text-muted-foreground">

              Nenhum plano de teste habilitado.

            </p>

            <Button asChild size="sm" variant="outline">

              <Link to="/planos-servidores">

                Configurar planos

              </Link>

            </Button>

          </div>

        ) : groups.map(group => (

          <section key={group.panel.id} className="space-y-3">

            <div className="flex items-center gap-2">

              <Server className="size-4 text-cyan-400" />

              <span className="text-sm font-bold uppercase">

                {group.panel.name}

              </span>

            </div>

            {group.plans.map(plan => (

              <div
                key={plan.id}
                className="overflow-hidden rounded-xl border border-amber-500/30"
              >

                <div className="space-y-1 bg-amber-500/10 p-3">

                  <p className="text-sm font-bold uppercase">

                    {plan.name}

                  </p>

                  <p className="text-xs text-muted-foreground">

                    {formatXuiDuration(
                      plan.durationValue,
                      plan.durationUnit
                    )}

                    {' · '}

                    {plan.adultContent
                      ? 'Com adulto'
                      : 'Sem adulto'}

                  </p>

                  <p className="text-xs text-muted-foreground">

                    {plan.connections} conexão(ões)

                  </p>

                </div>

                <Button

                  disabled={!!generating}

                  onClick={() => void generateTrial(plan)}

                  className="w-full gap-2 rounded-none bg-amber-500 text-black"

                  title="Gerar teste no servidor XUI"

                >

                  {generating === plan.id
                    ? <Loader2 className="size-4 animate-spin" />
                    : <Zap className="size-4" />}

                  {generating === plan.id
                    ? 'Gerando teste...'
                    : 'Gerar teste'}

                </Button>

              </div>

            ))}

          </section>

        ))}

        {!loading && !error && groups.length > 0 && (

          <p className="text-[11px] text-muted-foreground">

            Planos carregados automaticamente.
            A criação depende da autorização do servidor.

          </p>

        )}

        <Dialog

          open={trialOpen}

          onOpenChange={open => {

            if (!generationLock.current) {

              setTrialOpen(open)

              if (!open) {

                setTrialMessage('')
                setTrialNotice('')
                setCopied(false)

              }

            }

          }}

        >

          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">

            <DialogHeader>

              <DialogTitle className="flex items-center gap-2">

                <Zap className="size-5 text-amber-400" />

                {trialMessage
                  ? 'Teste gerado com sucesso'
                  : 'Gerar teste'}

              </DialogTitle>

              <DialogDescription>

                {trialMessage
                  ? 'Dados confirmados diretamente no XUI.'
                  : 'Geração de teste no servidor selecionado.'}

              </DialogDescription>

            </DialogHeader>

            {generating && (

              <div className="flex items-center gap-3 py-5">

                <Loader2 className="size-5 animate-spin" />

                Consultando servidor XUI...

              </div>

            )}

            {trialNotice && (

              <p role="status" className="rounded-lg border p-3 text-sm">

                {trialNotice}

              </p>

            )}

            {trialMessage && (

              <div className="space-y-3">

                <textarea

                  readOnly

                  value={trialMessage}

                  rows={14}

                  className="w-full rounded-lg border bg-background p-4 text-sm"

                />

                <Button

                  className="w-full bg-amber-500 text-black hover:bg-amber-400"

                  onClick={() => void copyTrial()}

                >

                  {copied
                    ? 'Mensagem copiada!'
                    : 'Copiar mensagem completa'}

                </Button>

              </div>

            )}

          </DialogContent>

        </Dialog>

      </CardContent>

    </Card>

  )

}
