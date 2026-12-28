import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft, Check, Copy, FileText, Mail, MessageCircle, Paperclip, ShieldAlert } from 'lucide-react'
import { EmailRecipients } from '../components/EmailRecipients'
import { ProcedureStepFooter, ProcedureStepper } from '../components/ProcedureStepNav'
import { PLANEJAMENTO_CC, PLANEJAMENTO_CC_STRING, PLANEJAMENTO_TO } from '../data/emailRecipients'

const orientationText = `Bom dia, Professor(a) [NOME].

Para dar continuidade ao processo de mudança de endereço e reinstalação dos equipamentos, mesmo quando a mudança ocorrer para um prédio contíguo, é necessário encaminhar um ofício da SEMED, devidamente assinado e destinado ao setor de Planejamento do projeto.

O ofício deverá ser enviado para o e-mail:

${PLANEJAMENTO_TO}

Com cópia para:

${PLANEJAMENTO_CC_STRING}

Para facilitar a análise e agilizar o atendimento, pedimos que o ofício contenha as seguintes informações:

• Nome e INEP da escola;
• Endereço antigo da unidade;
• Novo endereço completo, com CEP;
• Latitude e Longitude do novo endereço;
• Croqui ou planta baixa da nova escola, informando também se houve ampliação do número de salas de aula;
• Informação sobre a permanência dos equipamentos no endereço antigo;
• Informação sobre a existência de energia elétrica instalada no novo endereço.

Após preparar o ofício, realize o envio para os e-mails informados acima e, por gentileza, nos informe quando o envio for realizado para que possamos acompanhar o processo.

Pedimos também que, assim que o ofício estiver disponível, nos encaminhe uma cópia pelo WhatsApp, para que possamos realizar a solicitação por nossa parte.

Ficamos à disposição e aguardamos a confirmação do envio.`

const ADDRESS_STEPS = [
  { title: 'Confirmar mudança', short: 'Validação' },
  { title: 'Levantar informações', short: 'Diagnóstico' },
  { title: 'Orientar responsável', short: 'Ofício SEMED' },
  { title: 'Solicitar ao Planejamento', short: 'Envio' },
]

const initialData = { escola: '', inep: '', local: '', endereco: '', contato: '', latitude: '', longitude: '', fixa: '' }

export function MudancaEndereco({ onBack }) {
  const [stage, setStage] = useState(1)
  const [confirmed, setConfirmed] = useState(true)
  const [answers, setAnswers] = useState({ antigo: '', energia: '', salas: '' })
  const [orientationConfirmed, setOrientationConfirmed] = useState(false)
  const [copied, setCopied] = useState('')
  const [data, setData] = useState(initialData)

  const emailSubject = `MUDANÇA DE ENDEREÇO - ${data.escola || '[ESCOLA]'} - ${data.inep || '[INEP]'}`
  const emailBody = useMemo(
    () =>
      `Prezados,\n\nEm contato com a gestão da unidade escolar, fomos informados que a ${data.escola || '[ESCOLA]'} - INEP: ${data.inep || '[INEP]'} mudou de endereço e encontra-se atualmente no endereço informado abaixo.\n\nDessa forma, será necessária a remoção dos equipamentos instalados no endereço anterior e a reinstalação no novo endereço.\n\nDados do novo endereço:\n\nINEP: ${data.inep}\n\nEscola: ${data.escola}\n\nLocal: ${data.local}\n\nEndereço: ${data.endereco}\n\nContato: ${data.contato}\n\nLatitude: ${data.latitude}\n\nLongitude: ${data.longitude}\n\nLocalização fixa: ${data.fixa}\n\nInformações adicionais:\n\nOs equipamentos permanecem instalados no endereço antigo, correspondente à unidade desativada.\n\nO novo endereço já possui energia elétrica instalada, estando apto para receber os equipamentos.\n\nAs evidências do novo endereço e a planta baixa seguem anexadas para validação.\n\nAdicionalmente, informamos que o responsável pela unidade escolar foi devidamente orientado a encaminhar ofício ao setor de Planejamento, formalizando a mudança de endereço e solicitando a reinstalação dos equipamentos no novo local, conforme o procedimento estabelecido.\n\nFicamos à disposição para quaisquer esclarecimentos.`,
    [data],
  )

  const copy = async (value, key) => {
    await navigator.clipboard.writeText(value)
    setCopied(key)
    window.setTimeout(() => setCopied(''), 2200)
  }

  const goToStage = (nextStage) => {
    const target = Math.max(1, Math.min(ADDRESS_STEPS.length, nextStage))
    if (!confirmed && target > 1) return
    setStage(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const updateData = (field, value) => setData((current) => ({ ...current, [field]: value }))
  const updateAnswer = (field, value) => setAnswers((current) => ({ ...current, [field]: value }))
  const fullEmail = `Para: ${PLANEJAMENTO_TO}\nCC: ${PLANEJAMENTO_CC_STRING}\nAssunto: ${emailSubject}\n\n${emailBody}`

  const isLocked = !confirmed
  const nextStepTitle = ADDRESS_STEPS[stage]?.title

  return (
    <div className="address-flow">
      <button type="button" className="back-button" onClick={onBack}>
        <ArrowLeft size={16} /> Voltar para paralisados
      </button>

      <div className="address-heading">
        <span className="eyebrow">Procedimento operacional</span>
        <h1>Mudança de Endereço</h1>
        <p>Procedimento para confirmação da mudança, levantamento das condições do novo local e solicitação de reinstalação dos equipamentos.</p>
      </div>

      <ProcedureStepper
        steps={ADDRESS_STEPS}
        activeStep={stage}
        onStepChange={goToStage}
        lockedAfterStep={isLocked ? 1 : null}
      />

      <div className="wizard-step-body" key={stage}>
        {stage === 1 && (
          <section className="address-section">
            <AddressTitle
              number="01"
              title="Confirmar mudança de endereço"
              description="Confirmar com o(a) responsável pela escola se a unidade realmente realizou ou realizará uma mudança de endereço."
            />

            <div className="address-card">
              <CardHeading icon={<MessageCircle size={13} />} label="CONFIRMAÇÃO COM A RESPONSÁVEL" />
              <p>Confirmar com o(a) responsável pela escola se a unidade está em processo de mudança de endereço.</p>
              <CopyButton
                label="COPIAR PERGUNTA"
                copied={copied === 'q1'}
                copiedLabel="✓ Pergunta copiada!"
                onClick={() => copy('A escola mudou ou irá mudar de endereço?', 'q1')}
              />
            </div>

            <div className="address-decision">
              <strong>A escola confirmou a mudança de endereço?</strong>
              <div>
                <button
                  type="button"
                  className={confirmed ? 'selected' : ''}
                  onClick={() => setConfirmed(true)}
                >
                  <Check size={14} /> SIM — MUDANÇA CONFIRMADA
                </button>
                <button
                  type="button"
                  className={!confirmed ? 'selected' : ''}
                  onClick={() => {
                    setConfirmed(false)
                    setStage(1)
                  }}
                >
                  NÃO — MUDANÇA NÃO CONFIRMADA
                </button>
              </div>
            </div>

            {isLocked && (
              <div className="step-callout warning">
                <AlertTriangle size={18} />
                <div>
                  <strong>Mudança de endereço não confirmada</strong>
                  <p>Não seguir para este procedimento enquanto a mudança não for confirmada pela unidade escolar.</p>
                </div>
              </div>
            )}
          </section>
        )}

        {stage === 2 && (
          <section className="address-section">
            <AddressTitle
              number="02"
              title="Levantamento das informações"
              description="Após confirmar a mudança de endereço, levantar com o(a) responsável as informações necessárias sobre o endereço antigo e o novo local."
            />

            <div className="question-grid">
              <QuestionCard
                title="Equipamentos no endereço antigo"
                question="Os equipamentos permanecem instalados no endereço antigo?"
                value={answers.antigo}
                onChange={(value) => updateAnswer('antigo', value)}
              />
              <QuestionCard
                title="Energia elétrica no novo endereço"
                question="O novo endereço já possui energia elétrica instalada?"
                value={answers.energia}
                onChange={(value) => updateAnswer('energia', value)}
              />
              <QuestionCard
                title="Ampliação de salas"
                question="Houve ampliação do número de salas de aula no novo endereço?"
                value={answers.salas}
                onChange={(value) => updateAnswer('salas', value)}
              />
            </div>

            <div className="address-evidence">
              <FileText size={18} />
              <div>
                <h3>EVIDÊNCIAS DO NOVO ENDEREÇO</h3>
                <p>Coletar com o(a) responsável fotos do novo endereço e o croqui/planta baixa da nova unidade.</p>
                <strong>Devem ser coletadas fotos do novo local e o croqui/planta baixa.</strong>
                <span>Esses materiais serão anexados na solicitação ao Planejamento (Etapa 4).</span>
              </div>
            </div>
          </section>
        )}

        {stage === 3 && (
          <section className="address-section">
            <AddressTitle
              number="03"
              title="Orientação à responsável"
              description="Orientar a responsável sobre o envio do ofício da SEMED ao setor de Planejamento."
            />

            <div className="address-card address-orientation">
              <CardHeading
                icon={<MessageCircle size={13} />}
                label="COMUNICAÇÃO OFICIAL"
                title="ORIENTAÇÃO À RESPONSÁVEL — OFÍCIO DE MUDANÇA DE ENDEREÇO"
              />
              <pre>{orientationText}</pre>
              <CopyButton
                label="COPIAR ORIENTAÇÃO"
                copied={copied === 'orientation'}
                copiedLabel="✓ Orientação copiada!"
                onClick={() => copy(orientationText, 'orientation')}
              />
            </div>

            <div className="address-card">
              <CardHeading
                icon={<ShieldAlert size={13} />}
                label="CONFIRMAÇÃO DA ORIENTAÇÃO"
                title="CONFIRMAÇÃO DA ORIENTAÇÃO"
              />
              <p>Após enviar a orientação, solicitar à responsável a confirmação do recebimento.</p>
              <div className="address-question">
                <strong>Confirma o recebimento da orientação?</strong>
                <CopyButton
                  label="COPIAR PERGUNTA"
                  copied={copied === 'q2'}
                  copiedLabel="✓ Pergunta copiada!"
                  onClick={() => copy('Confirma o recebimento da orientação?', 'q2')}
                />
              </div>
              <button
                type="button"
                className="address-confirm"
                onClick={() => setOrientationConfirmed(true)}
              >
                {orientationConfirmed ? (
                  <>
                    <Check size={14} /> ✓ Responsável confirmou o recebimento da orientação.
                  </>
                ) : (
                  'PENDENTE — MARCAR COMO CONFIRMADO'
                )}
              </button>
            </div>

            <div className="step-note-card">
              <div className="card-heading">
                <div>
                  <span className="mini-label">
                    <Paperclip size={13} /> Registro e acompanhamento
                  </span>
                  <h2>EVIDÊNCIA E CÓPIA DO OFÍCIO</h2>
                </div>
              </div>
              <div className="step-note-grid two-cols">
                <div className="step-note-item">
                  <span className="step-note-tag">EVIDÊNCIA NO CHAMADO</span>
                  <strong>Print da orientação</strong>
                  <p>
                    Guardar no chamado o print da conversa demonstrando que a responsável recebeu e foi devidamente
                    orientada sobre o procedimento.
                  </p>
                </div>
                <div className="step-note-item">
                  <span className="step-note-tag">AGUARDAR CÓPIA</span>
                  <strong>Ofício pelo WhatsApp</strong>
                  <p>
                    Assim que a responsável conseguir o ofício, solicite o envio de uma cópia pelo WhatsApp para
                    utilizar na Etapa 4.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {stage === 4 && (
          <section className="address-section">
            <AddressTitle
              number="04"
              title="Solicitação ao Planejamento"
              description="Após receber o ofício da responsável, realizar a solicitação por e-mail com as evidências e planta baixa anexadas."
            />
            <AddressEmail
              data={data}
              updateData={updateData}
              emailSubject={emailSubject}
              emailBody={emailBody}
              fullEmail={fullEmail}
              copied={copied}
              copy={copy}
            />
          </section>
        )}
      </div>

      <ProcedureStepFooter
        activeStep={stage}
        totalSteps={ADDRESS_STEPS.length}
        nextStepTitle={nextStepTitle}
        onPrev={() => goToStage(stage - 1)}
        onNext={() => goToStage(stage + 1)}
        canAdvance={!(stage === 1 && isLocked)}
        blockedReason={
          stage === 1 && isLocked ? 'Confirme a mudança de endereço para prosseguir para a Etapa 2.' : ''
        }
      />
    </div>
  )
}

function AddressTitle({ number, title, description }) {
  return (
    <div className="address-title">
      <span>{number}</span>
      <div>
        <em>PASSO {number}</em>
        <h2>
          ETAPA {Number(number)} — {title}
        </h2>
        <p>{description}</p>
      </div>
    </div>
  )
}

function CardHeading({ icon, label, title }) {
  return (
    <div className="address-card-heading">
      <span className="address-label">
        {icon} {label}
      </span>
      {title && <h2>{title}</h2>}
    </div>
  )
}

function CopyButton({ label, copied, copiedLabel = '✓ Copiado!', onClick }) {
  return (
    <button type="button" className={`address-copy ${copied ? 'copied' : ''}`} onClick={onClick}>
      {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? copiedLabel : label}
    </button>
  )
}

function QuestionCard({ title, question, value, onChange }) {
  return (
    <div className="question-card">
      <span className="address-label">LEVANTAMENTO</span>
      <h3>{title}</h3>
      <p>{question}</p>
      <div>
        {['Sim', 'Não'].map((option) => (
          <button
            type="button"
            className={value === option ? 'selected' : ''}
            onClick={() => onChange(option)}
            key={option}
          >
            {value === option && <Check size={13} />} {option}
          </button>
        ))}
      </div>
    </div>
  )
}

function AddressEmail({ data, updateData, emailSubject, emailBody, fullEmail, copied, copy }) {
  const fields = [
    ['escola', 'Escola'],
    ['inep', 'INEP'],
    ['local', 'Local'],
    ['endereco', 'Endereço'],
    ['contato', 'Contato'],
    ['latitude', 'Latitude'],
    ['longitude', 'Longitude'],
    ['fixa', 'Localização fixa'],
  ]

  return (
    <div className="address-email">
      <div className="address-card">
        <CardHeading icon={<FileText size={13} />} label="PREENCHIMENTO" title="Dados do novo endereço" />
        <div className="address-form">
          {fields.map(([field, label]) => (
            <label key={field}>
              <span>{label}</span>
              <input
                value={data[field]}
                onChange={(event) => updateData(field, event.target.value)}
                placeholder={label}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="address-card address-mail-card">
        <CardHeading
          icon={<Mail size={13} />}
          label="SOLICITAÇÃO DA EQUIPE"
          title="Modelo de e-mail — Mudança de Endereço"
        />
        <div className="address-mail-meta">
          <EmailRecipients to={PLANEJAMENTO_TO} cc={PLANEJAMENTO_CC} copy={copy} copied={copied} />
          <CopyField label="Assunto" value={emailSubject} copy={copy} copied={copied} />
          <div className="address-attachments-block">
            <span>ANEXOS OBRIGATÓRIOS</span>
            <p>
              <Paperclip size={14} /> Ofício.pdf (enviado pela escola)
            </p>
            <p>
              <Paperclip size={14} /> Fotos/evidências do novo endereço
            </p>
            <p>
              <Paperclip size={14} /> Croqui / planta baixa da nova unidade
            </p>
          </div>
        </div>
        <pre>{emailBody}</pre>
        <div className="email-actions">
          <CopyButton
            label="COPIAR E-MAIL COMPLETO"
            copied={copied === 'email'}
            copiedLabel="✓ E-mail copiado!"
            onClick={() => copy(fullEmail, 'email')}
          />
          <button
            type="button"
            className="address-body-copy"
            onClick={() => copy(emailBody, 'body')}
          >
            <Copy size={14} /> Copiar corpo do e-mail
          </button>
        </div>
      </div>
    </div>
  )
}

function CopyField({ label, value, copy, copied }) {
  return (
    <div className="address-copy-field wide-field">
      <span>{label}</span>
      <div>
        <code>{value}</code>
        <button type="button" onClick={() => copy(value, label)} aria-label={`Copiar ${label}`}>
          <Copy size={13} />
        </button>
      </div>
      {copied === label && <small>Copiado!</small>}
    </div>
  )
}
