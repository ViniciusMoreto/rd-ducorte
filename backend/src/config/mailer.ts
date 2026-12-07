import nodemailer from "nodemailer";
import { env } from "./env.js";

// Envio de e-mail via SMTP das variáveis de ambiente.
// REGRA IMPORTANTE: se o SMTP não estiver configurado, o envio NÃO é simulado.
// O link é registrado no log do servidor e a função retorna { enviado: false },
// para que a rota responda informando que o e-mail não está configurado.

export interface EnvioEmail {
  enviado: boolean;
  motivo?: string;
}

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!env.smtpConfigurado) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
    });
  }
  return transporter;
}

export async function enviarEmail(
  para: string,
  assunto: string,
  texto: string,
  html: string,
): Promise<EnvioEmail> {
  const t = getTransporter();
  if (!t) {
    // Sem SMTP: registra o conteúdo no log (útil em dev/homologação) e sinaliza.
    console.log(
      `[EMAIL NÃO CONFIGURADO] Para: ${para} | Assunto: ${assunto}\n${texto}`,
    );
    return { enviado: false, motivo: "smtp-nao-configurado" };
  }
  try {
    await t.sendMail({ from: env.smtp.from, to: para, subject: assunto, text: texto, html });
    return { enviado: true };
  } catch (err) {
    console.error("[EMAIL] Falha ao enviar e-mail:", err);
    return { enviado: false, motivo: "falha-envio" };
  }
}

export function linkRecuperacaoSenha(token: string): string {
  return `${env.frontendUrl.replace(/\/$/, "")}/redefinir-senha?token=${token}`;
}

export function linkConfirmacaoEmail(token: string): string {
  return `${env.frontendUrl.replace(/\/$/, "")}/confirmar-email?token=${token}`;
}
