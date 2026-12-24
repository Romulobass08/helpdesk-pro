CREATE TABLE IF NOT EXISTS TblCategoria (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(80) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS TblChamado (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  clienteId INT UNSIGNED NOT NULL,
  atendenteId INT UNSIGNED NULL,
  categoriaId INT UNSIGNED NOT NULL,
  titulo VARCHAR(120) NOT NULL,
  descricao VARCHAR(2000) NOT NULL,
  referenciaSeed VARCHAR(40) NULL UNIQUE,
  prioridade ENUM('baixa','normal','alta','urgente') NOT NULL DEFAULT 'normal',
  status ENUM('aberto','em_atendimento','resolvido') NOT NULL DEFAULT 'aberto',
  ultimaMensagem INT UNSIGNED NOT NULL DEFAULT 0,
  criadoEm DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (clienteId) REFERENCES TblUsuario(id),
  FOREIGN KEY (atendenteId) REFERENCES TblUsuario(id),
  FOREIGN KEY (categoriaId) REFERENCES TblCategoria(id),
  INDEX idx_chamado_cliente (clienteId,id),
  INDEX idx_chamado_status (status,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS TblMensagem (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  chamadoId INT UNSIGNED NOT NULL,
  autorId INT UNSIGNED NOT NULL,
  ordem INT UNSIGNED NOT NULL,
  referencia CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  texto VARCHAR(1500) NOT NULL,
  criadoEm DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (chamadoId) REFERENCES TblChamado(id),
  FOREIGN KEY (autorId) REFERENCES TblUsuario(id),
  UNIQUE (chamadoId,autorId,referencia),
  UNIQUE (chamadoId,ordem)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS TblLeitura (
  chamadoId INT UNSIGNED NOT NULL,
  usuarioId INT UNSIGNED NOT NULL,
  ordem INT UNSIGNED NOT NULL,
  PRIMARY KEY (chamadoId,usuarioId),
  FOREIGN KEY (chamadoId) REFERENCES TblChamado(id),
  FOREIGN KEY (usuarioId) REFERENCES TblUsuario(id),
  FOREIGN KEY (chamadoId,ordem) REFERENCES TblMensagem(chamadoId,ordem)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO TblCategoria (nome) VALUES ('Acesso'), ('Falha técnica'), ('Dúvida'), ('Solicitação')
ON DUPLICATE KEY UPDATE id=id;
