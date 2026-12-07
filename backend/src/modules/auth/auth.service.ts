import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { enviarEmail, linkConfirmacaoEmail, linkRecuperacaoSenha } from "../../config/mailer.js";
import { prisma } from "../../config/prisma.js";
import {
  badRequest,
  conflict,
  forbidden,
  notFound,
  unauthorized,
} from "../../utils/errors.js";
import { gerarToken, hashToken } from "../../utils/tokens.js";

export interface UsuarioPublico {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  papel: "CLIENTE" | "ADMIN";
  ativo: boolean;
}

export function paraPublico(u: {
  id: string;
  nome: string;
  email: string;
  telefone: string | null;
  papel: "CLIENTE" | "ADMIN";
  ativo: boolean;
}): UsuarioPublico {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    telefone: u.telefone,
    papel: u.papel,
    ativo: u.ativo,
  };
}

function gerarJwt(userId: string, papel: "CLIENTE" | "ADMIN"): string {
  return jwt.sign({ sub: userId, papel }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  } as jwt.SignOptions);
}

const SENHA_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
// Senha mínima: 8 caracteres, com ao menos uma letra e um número.

/** Cadastro de cliente. E-mail único; senha ≥ 8 caracteres. */
export async function cadastrar(input: {
  nome: string;
  email: string;
  telefone?: string;
  senha: string;
}): Promise<{ usuario: UsuarioPublico; token: string }> {
  const existente = await prisma.user.findUnique({ where: { email: input.email } });
  if (existente) throw conflict("Já existe uma conta com este e-mail.");
  if (!SENHA_REGEX.test(input.senha)) {
    throw badRequest("A senha deve ter ao menos 8 caracteres, com letra e número.");
  }
  const senhaHash = await bcrypt.hash(input.senha, 10);
  const usuario = await prisma.user.create({
    data: {
      nome: input.nome,
      email: input.email,
      telefone: input.telefone ?? null,
      senhaHash,
      papel: "CLIENTE",
    },
  });
  return { usuario: paraPublico(usuario), token: gerarJwt(usuario.id, usuario.papel) };
}

/** Login por e-mail/senha. */
export async function login(
  email: string,
  senha: string,
): Promise<{ usuario: UsuarioPublico; token: string }> {
  const usuario = await prisma.user.findUnique({ where: { email } });
  if (!usuario) throw unauthorized("E-mail ou senha inválidos.");
  if (!usuario.ativo) throw forbidden("Conta desativada. Fale com a barbearia.");
  const ok = await bcrypt.compare(senha, usuario.senhaHash);
  if (!ok) throw unauthorized("E-mail ou senha inválidos.");
  return { usuario: paraPublico(usuario), token: gerarJwt(usuario.id, usuario.papel) };
}

/** Há algum admin cadastrado? (first-access / setup) */
export async function setupStatus(): Promise<{ setupDone: boolean }> {
  const admin = await prisma.user.findFirst({ where: { papel: "ADMIN" } });
  return { setupDone: Boolean(admin) };
}

/** Cria o PRIMEIRO admin. Se já existir admin, retorna 403. */
export async function setupPrimeiroAdmin(input: {
  nome: string;
  email: string;
  telefone?: string;
  senha: string;
}): Promise<{ usuario: UsuarioPublico; token: string }> {
  const { setupDone } = await setupStatus();
  if (setupDone) {
    throw forbidden("A configuração inicial já foi concluída.");
  }
  const existente = await prisma.user.findUnique({ where: { email: input.email } });
  if (existente) throw conflict("Já existe uma conta com este e-mail.");
  if (!SENHA_REGEX.test(input.senha)) {
    throw badRequest("A senha deve ter ao menos 8 caracteres, com letra e número.");
  }
  const senhaHash = await bcrypt.hash(input.senha, 10);
  const usuario = await prisma.user.create({
    data: {
      nome: input.nome,
      email: input.email,
      telefone: input.telefone ?? null,
      senhaHash,
      papel: "ADMIN",
    },
  });
  return { usuario: paraPublico(usuario), token: gerarJwt(usuario.id, usuario.papel) };
}

// ---------------------------------------------------------------------------
// Recuperação de senha
// ---------------------------------------------------------------------------

/**
 * Solicita reset de senha. NÃO revela se o e-mail existe (resposta genérica).
 * Se o SMTP não estiver configurado, o link vai para o log e a resposta informa isso.
 */
export async function solicitarResetSenha(email: string): Promise<{
  mensagem: string;
  emailConfigurado: boolean;
}> {
  const usuario = await prisma.user.findUnique({ where: { email } });
  // Resposta genérica nos dois casos — não revelar se o e-mail existe.
  const generica =
    "Se existir uma conta com este e-mail, você receberá as instruções para redefinir a senha.";
  if (!usuario) return { mensagem: generica, emailConfigurado: env.smtpConfigurado };

  const { token, tokenHash } = gerarToken();
  await prisma.passwordReset.create({
    data: {
      userId: usuario.id,
      tokenHash,
      expiraEm: new Date(Date.now() + 60 * 60 * 1000), // 1 hora
    },
  });
  const link = linkRecuperacaoSenha(token);
  const resultado = await enviarEmail(
    usuario.email,
    "RD DuCorte — Redefinir senha",
    `Olá, ${usuario.nome}.\n\nPara redefinir sua senha, acesse o link (válido por 1 hora):\n${link}\n\nSe você não pediu isso, ignore este e-mail.`,
    `<p>Olá, ${usuario.nome}.</p><p>Para redefinir sua senha, <a href="${link}">clique aqui</a> (válido por 1 hora).</p><p>Se você não pediu isso, ignore este e-mail.</p>`,
  );
  if (!resultado.enviado) {
    return {
      mensagem:
        "O envio de e-mail não está configurado no servidor. O link de redefinição foi registrado no log do servidor — peça ao administrador.",
      emailConfigurado: false,
    };
  }
  return { mensagem: generica, emailConfigurado: true };
}

/** Redefine a senha com o token recebido por e-mail. Token de uso único. */
export async function redefinirSenha(token: string, novaSenha: string): Promise<void> {
  if (!SENHA_REGEX.test(novaSenha)) {
    throw badRequest("A senha deve ter ao menos 8 caracteres, com letra e número.");
  }
  const registro = await prisma.passwordReset.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!registro || registro.usadoEm || registro.expiraEm < new Date()) {
    throw badRequest("Link inválido ou expirado. Solicite uma nova redefinição.");
  }
  const senhaHash = await bcrypt.hash(novaSenha, 10);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: registro.userId },
      data: { senhaHash },
    }),
    prisma.passwordReset.update({
      where: { id: registro.id },
      data: { usadoEm: new Date() },
    }),
  ]);
}

// ---------------------------------------------------------------------------
// Troca de e-mail (com verificação) e troca de senha
// ---------------------------------------------------------------------------

/** Solicita troca de e-mail: envia token ao NOVO e-mail; o antigo vale até confirmar. */
export async function solicitarTrocaEmail(
  userId: string,
  novoEmail: string,
): Promise<{ mensagem: string; emailConfigurado: boolean }> {
  const usuario = await prisma.user.findUnique({ where: { id: userId } });
  if (!usuario) throw notFound("Usuário não encontrado.");
  if (novoEmail === usuario.email) {
    throw badRequest("O novo e-mail é igual ao atual.");
  }
  const emUso = await prisma.user.findUnique({ where: { email: novoEmail } });
  if (emUso) throw conflict("Já existe uma conta com este e-mail.");

  const { token, tokenHash } = gerarToken();
  await prisma.emailVerification.create({
    data: {
      userId,
      tokenHash,
      novoEmail,
      expiraEm: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 horas
    },
  });
  const link = linkConfirmacaoEmail(token);
  const resultado = await enviarEmail(
    novoEmail,
    "RD DuCorte — Confirme seu novo e-mail",
    `Olá, ${usuario.nome}.\n\nPara confirmar a troca do seu e-mail na RD DuCorte, acesse o link (válido por 24 horas):\n${link}\n\nSe você não pediu isso, ignore este e-mail.`,
    `<p>Olá, ${usuario.nome}.</p><p>Para confirmar a troca do seu e-mail, <a href="${link}">clique aqui</a> (válido por 24 horas).</p><p>Se você não pediu isso, ignore este e-mail.</p>`,
  );
  if (!resultado.enviado) {
    return {
      mensagem:
        "O envio de e-mail não está configurado no servidor. O link de confirmação foi registrado no log do servidor — peça ao administrador.",
      emailConfigurado: false,
    };
  }
  return {
    mensagem: "Enviamos um link de confirmação para o novo e-mail.",
    emailConfigurado: true,
  };
}

/** Confirma a troca de e-mail com o token. Token de uso único. */
export async function confirmarTrocaEmail(token: string): Promise<UsuarioPublico> {
  const registro = await prisma.emailVerification.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!registro || registro.usadoEm || registro.expiraEm < new Date()) {
    throw badRequest("Link inválido ou expirado. Solicite a troca novamente.");
  }
  const emUso = await prisma.user.findUnique({ where: { email: registro.novoEmail } });
  if (emUso && emUso.id !== registro.userId) {
    throw conflict("Este e-mail já está em uso por outra conta.");
  }
  const [usuario] = await prisma.$transaction([
    prisma.user.update({
      where: { id: registro.userId },
      data: { email: registro.novoEmail },
    }),
    prisma.emailVerification.update({
      where: { id: registro.id },
      data: { usadoEm: new Date() },
    }),
  ]);
  return paraPublico(usuario);
}

/** Troca de senha (senha atual obrigatória). */
export async function trocarSenha(
  userId: string,
  senhaAtual: string,
  novaSenha: string,
): Promise<void> {
  const usuario = await prisma.user.findUnique({ where: { id: userId } });
  if (!usuario) throw notFound("Usuário não encontrado.");
  const ok = await bcrypt.compare(senhaAtual, usuario.senhaHash);
  if (!ok) throw unauthorized("A senha atual está incorreta.");
  if (!SENHA_REGEX.test(novaSenha)) {
    throw badRequest("A nova senha deve ter ao menos 8 caracteres, com letra e número.");
  }
  const senhaHash = await bcrypt.hash(novaSenha, 10);
  await prisma.user.update({ where: { id: userId }, data: { senhaHash } });
}
