import { useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft, Check, Copy, FileText, Mail, MessageCircle, Paperclip, ShieldAlert } from 'lucide-react'
import { EmailRecipients } from '../components/EmailRecipients'
import { ProcedureStepFooter, ProcedureStepper } from '../components/ProcedureStepNav'
import { PLANEJAMENTO_CC, PLANEJAMENTO_CC_STRING, PLANEJAMENTO_TO } from '../data/emailRecipients'

const orientationText = `Para dar continuidade ao processo, é necessário encaminhar um e-mail para ${PLANEJAMENTO_TO} com cópia para ${PLANEJAMENTO_CC_STRING}, anexando um ofício da escola informando que a reforma foi finalizada e solicitando a reinstalação dos equipamentos.

O ofício deverá conter as seguintes informações:

- Nome e INEP da escola;
- Endereço completo da escola, com CEP;
- Latitude e Longitude da unidade;
- Informação de que a reforma foi concluída;
- Solicitação de reinstalação dos equipamentos;
- Esclarecimento sobre a motivação da situação da escola (informando que a unidade permaneceu em reforma).
Após elaborar o ofício:

1. Abra o e-mail e clique em "Escrever" ou "Novo e-mail";
2. No campo Destinatário, informe: ${PLANEJAMENTO_TO};
3. No campo Cópia (CC), informe: ${PLANEJAMENTO_CC_STRING};
4. No Assunto, utilize:
"Solicitação de reinstalação de equipamentos pós-reforma - INEP: [INEP da escola]";
5. Anexe o ofício ao e-mail;
6. Confira se o anexo foi incluído corretamente e clique em "Enviar".
Após o envio, por gentileza, nos informe para que possamos acompanhar a solicitação e dar continuidade ao atendimento.`

const FINISHED_STEPS = [
  { title: 'Confirmar conclusão', short: 'Validação' },
  { title: 'Evidências e orientação', short: 'Fotos e ofício' },
  { title: 'Solicitação ao Planejamento', short: 'Reinstalação' },
]

const initialSchool = { inep: '', escola: '', local: '', endereco: '', latitude: '', longitude: '' }

export function ReformaFinalizada({ onBack, onOngoing }) {
  const [stage, setStage] = useState(1)
  const [decision, setDecision] = useState('sim')
  const [confirmation, setConfirmation] = useState('pending')
  const [copied, setCopied] = useState('')
  const [school, setSchool] = useState(initialSchool)

  const emailSubject = `REFORMA FINALIZADA - ${school.escola || 'ESCOLA'} - ${school.inep || 'INEP'}`
  const emailBody = useMemo(
    () =>
      `Prezados,\n\nInformamos que a unidade escolar concluiu a reforma de sua estrutura física.\n\nINEP: ${school.inep || ''}\n\nEscola: ${school.escola || ''}\n\nLocal: ${school.local || ''}\n\nEndereço: ${school.endereco || ''}\n\nLatitude: ${school.latitude || ''}\n\nLongitude: ${school.longitude || ''}\n\nApós verificação realizada no local, com a devida coleta de evidências, constatou-se que o ambiente encontra-se em conformidade com os requisitos necessários, estando apto para a execução das atividades de reinstalação dos equipamentos.\n\nAdicionalmente, informamos que a responsável pela unidade escolar foi devidamente orientada a encaminhar ofício ao setor de Planejamento, formalizando a conclusão da reforma e solicitando a reinstalação dos equipamentos, conforme procedimento estabelecido.`,
    [school],
  )

  const copy = async (value, key) => {
    await navigator.clipboard.writeText(value)
    setCopied(key)
    window.setTimeout(() => setCopied(''), 2200)
  }

  const updateSchool = (field, value) => setSchool((current) => ({ ...current, [field]: value }))

  const goToStage = (nextStage) => {
    const target = Math.max(1, Math.min(FINISHED_STEPS.length, nextStage))
    if (decision === 'nao' && target > 1) return
    setStage(target)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const isLocked = decision === 'nao'
  const nextStepTitle = FINISHED_STEPS[stage]?.title

  return (
    <div className="finished-flow">
      <button type="button" className="back-button" onClick={onBack}>
        <ArrowLeft size={16} /> Voltar para reforma escolar
      </button>

      <div className="finished-heading">
        <div>
          <span className="eyebrow">Procedimento operacional</span>
          <h1>Reforma Finalizada</h1>
          <p>Procedimento para confirmação da conclusão da reforma e solicitação de reinstalação dos equipamentos.</p>
        </div>
        <span className="finished-flow-badge">✦ Fluxo guiado</span>
      </div>

      <ProcedureStepper
        steps={FINISHED_STEPS}
        activeStep={stage}
        onStepChange={goToStage}
        lockedAfterStep={isLocked ? 1 : null}
      />

      <div className="wizard-step-body" key={stage}>
        {stage === 1 && (
          <section className="finished-section">
            <FinishedTitle
              number="01"
              title="Confirmar conclusão"
              description="Entrar em contato com o(a) responsável pela escola e verificar se a reforma da unidade foi concluída."
            />

            <div className="finished-confirm-card">
              <div className="finished-card-heading">
                <div>
                  <span className="finished-label">
                    <MessageCircle size={13} /> Confirmação com a escola
                  </span>
                  <h2>CONFIRMAÇÃO COM A ESCOLA</h2>
                </div>
                <button
                  type="button"
                  className="finished-copy-icon"
                  onClick={() => copy('A reforma da escola foi finalizada?', 'question-1')}
                  aria-label="Copiar pergunta"
                >
                  <Copy size={16} />
                </button>
              </div>
              <p>Perguntar ao(à) responsável pela escola se a reforma da unidade foi finalizada.</p>
              <CopyButton
                label="COPIAR PERGUNTA"
                copied={copied === 'question-1'}
                copiedLabel="✓ PERGUNTA COPIADA!"
                onClick={() => copy('A reforma da escola foi finalizada?', 'question-1')}
              />
            </div>

            <div className="finished-question">
              <strong>A reforma foi finalizada?</strong>
              <div>
                <button
                  type="button"
                  className={decision === 'sim' ? 'selected' : ''}
                  onClick={() => setDecision('sim')}
                >
                  <Check size={15} /> SIM — REFORMA FINALIZADA
                </button>
                <button
                  type="button"
                  className={decision === 'nao' ? 'selected negative' : 'negative'}
                  onClick={() => {
                    setDecision('nao')
                    setStage(1)
                  }}
                >
                  <ArrowLeft size={15} /> NÃO — REFORMA AINDA EM ANDAMENTO
                </button>
              </div>
            </div>

            {isLocked && (
              <div className="step-callout warning">
                <AlertTriangle size={18} />
                <div>
                  <strong>A reforma ainda não foi finalizada</strong>
                  <p>Siga o procedimento "Reforma em andamento" para continuar o atendimento.</p>
                  <button type="button" className="finished-primary-button inline-cta" onClick={onOngoing}>
                    IR PARA REFORMA EM ANDAMENTO
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {stage === 2 && (
          <section className="finished-section">
            <FinishedTitle
              number="02"
              title="Evidências e orientação"
              description="Coletar fotos da escola após a reforma e orientar a responsável sobre o envio do ofício ao setor de Planejamento."
            />

            <div className="finished-orientation-card">
              <div className="finished-card-heading">
                <div>
                  <span className="finished-label">
                    <MessageCircle size={13} /> Comunicação oficial
                  </span>
                  <h2>ORIENTAÇÃO À RESPONSÁVEL — OFÍCIO DE REINSTALAÇÃO</h2>
                </div>
                <button
                  type="button"
                  className="finished-copy-icon"
                  onClick={() => copy(orientationText, 'orientation')}
                  aria-label="Copiar orientação"
                >
                  <Copy size={16} />
                </button>
              </div>
              <pre>{orientationText}</pre>
              <CopyButton
                label="COPIAR ORIENTAÇÃO"
                copied={copied === 'orientation'}
                copiedLabel="✓ ORIENTAÇÃO COPIADA!"
                onClick={() => copy(orientationText, 'orientation')}
              />
            </div>

            <div className="finished-confirmation-card">
              <div className="finished-card-heading">
                <div>
                  <span className="finished-label">
                    <ShieldAlert size={13} /> Importante
                  </span>
                  <h2>CONFIRMAÇÃO DA ORIENTAÇÃO</h2>
                </div>
                <span className={`finished-status ${confirmation === 'confirmed' ? 'confirmed' : ''}`}>
                  {confirmation === 'confirmed' ? 'CONFIRMADO' : 'PENDENTE'}
                </span>
              </div>
              <p>Após enviar a orientação, solicitar à responsável a confirmação de recebimento.</p>
              <div className="finished-question-prompt">
                <strong>Confirma o recebimento da orientação?</strong>
                <CopyButton
                  label="COPIAR PERGUNTA"
                  copied={copied === 'question-2'}
                  copiedLabel="✓ PERGUNTA COPIADA!"
                  onClick={() => copy('Confirma o recebimento da orientação?', 'question-2')}
                />
              </div>
              <button
                type="button"
                className="finished-confirm-button"
                onClick={() => setConfirmation('confirmed')}
              >
                {confirmation === 'confirmed' ? (
                  <>
                    <Check size={15} /> Responsável confirmou o recebimento da orientação.
                  </>
                ) : (
                  'Marcar como confirmado'
                )}
              </button>
            </div>

            <div className="step-note-card">
              <div className="card-heading">
                <div>
                  <span className="mini-label">
                    <FileText size={13} /> Evidências obrigatórias no chamado
                  </span>
                  <h2>O QUE REGISTRAR NESTA ETAPA</h2>
                </div>
              </div>
              <div className="step-note-grid two-cols">
                <div className="step-note-item">
                  <span className="step-note-tag">01 — FOTOS PÓS-REFORMA</span>
                  <strong>Ambiente pronto para reinstalação</strong>
                  <p>
                    Colete fotos da escola após a reforma, incluindo os cômodos e ambientes relevantes, e registre no
                    chamado.
                  </p>
                </div>
                <div className="step-note-item">
                  <span className="step-note-tag">02 — PRINT DA ORIENTAÇÃO</span>
                  <strong>Comprovação do envio ao Planejamento</strong>
                  <p>
                    Guarde no chamado o print da conversa demonstrando que a responsável recebeu a orientação sobre o
                    ofício.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        {stage === 3 && (
          <section className="finished-section">
            <FinishedTitle
              number="03"
              title="Solicitação de reinstalação ao Planejamento"
              description="Após a coleta das evidências e a orientação da responsável, realizar a solicitação de reinstalação dos equipamentos via e-mail por nossa parte."
            />
            <TeamFinishedEmail
              school={school}
              updateSchool={updateSchool}
              emailSubject={emailSubject}
              emailBody={emailBody}
              copy={copy}
              copied={copied}
            />
          </section>
        )}
      </div>

      <ProcedureStepFooter
        activeStep={stage}
        totalSteps={FINISHED_STEPS.length}
        nextStepTitle={nextStepTitle}
        onPrev={() => goToStage(stage - 1)}
        onNext={() => goToStage(stage + 1)}
        canAdvance={!(stage === 1 && isLocked)}
        blockedReason={
          stage === 1 && isLocked ? 'Confirme a conclusão da reforma para avançar para a Etapa 2.' : ''
        }
      />
    </div>
  )
}

function FinishedTitle({ number, title, description }) {
  return (
    <div className="finished-title">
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

function CopyButton({ label, copied, copiedLabel, onClick }) {
  return (
    <button type="button" className={`finished-copy-button ${copied ? 'copied' : ''}`} onClick={onClick}>
      {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? copiedLabel : label}
    </button>
  )
}

function TeamFinishedEmail({ school, updateSchool, emailSubject, emailBody, copy, copied }) {
  const fields = [
    ['inep', 'INEP'],
    ['escola', 'Escola'],
    ['local', 'Local'],
    ['endereco', 'Endereço'],
    ['latitude', 'Latitude'],
    ['longitude', 'Longitude'],
  ]
  const fullEmail = `Para: ${PLANEJAMENTO_TO}\nCC: ${PLANEJAMENTO_CC_STRING}\nAssunto: ${emailSubject}\n\n${emailBody}`

  return (
    <div className="finished-team-email">
      <div className="finished-school-form">
        <div className="finished-card-heading">
          <div>
            <span className="finished-label">
              <FileText size={13} /> Preenchimento
            </span>
            <h2>DADOS DA ESCOLA</h2>
          </div>
        </div>
        <div>
          {fields.map(([field, label]) => (
            <label key={field}>
              <span>{label}</span>
              <input
                value={school[field]}
                onChange={(event) => updateSchool(field, event.target.value)}
                placeholder={label}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="finished-mail-card">
        <div className="finished-card-heading">
          <div>
            <span className="finished-label">
              <Mail size={13} /> Solicitação da equipe
            </span>
            <h2>MODELO DE E-MAIL — REFORMA FINALIZADA</h2>
          </div>
          <button
            type="button"
            className="finished-copy-icon"
            onClick={() => copy(emailBody, 'email-body')}
            aria-label="Copiar corpo do e-mail"
          >
            <Copy size={16} />
          </button>
        </div>
        <div className="finished-mail-fields">
          <EmailRecipients to={PLANEJAMENTO_TO} cc={PLANEJAMENTO_CC} copy={copy} copied={copied} />
          <CopyField label="ASSUNTO" value={emailSubject} copy={copy} copied={copied} />
          <div className="finished-attachments">
            <span>ANEXOS OBRIGATÓRIOS</span>
            <p>
              <Paperclip size={14} /> EVIDENCIAS_REFORMA_FINALIZADA
            </p>
            <p>
              <Paperclip size={14} /> OFICIO
            </p>
          </div>
        </div>
        <pre>{emailBody}</pre>
        <div className="email-actions">
          <CopyButton
            label="COPIAR E-MAIL COMPLETO"
            copied={copied === 'email-full'}
            copiedLabel="✓ E-MAIL COPIADO!"
            onClick={() => copy(fullEmail, 'email-full')}
          />
          <button
            type="button"
            className="finished-body-copy"
            onClick={() => copy(emailBody, 'email-body')}
          >
            <Copy size={14} /> Copiar corpo
          </button>
        </div>
      </div>
    </div>
  )
}

function CopyField({ label, value, copy, copied }) {
  return (
    <div className="finished-copy-field">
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
