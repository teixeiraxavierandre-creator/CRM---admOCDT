/** Erro de regra de negócio com mensagem pronta para mostrar ao usuário. */
export class DomainError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
    this.name = "DomainError";
  }
}

/** Usuário sem permissão para a ação. */
export class ForbiddenError extends Error {
  constructor(message = "Você não tem permissão para esta ação.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Registro inexistente OU fora do escopo do usuário.
 * Propositalmente a mesma resposta nos dois casos: não revela que o ID existe.
 */
export class NotFoundError extends Error {
  constructor(message = "Registro não encontrado.") {
    super(message);
    this.name = "NotFoundError";
  }
}
