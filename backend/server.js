
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORTA = 3000;

const arquivoDados = path.join(__dirname, "db.json");
const pastaFrontend = path.join(__dirname, "..", "frontend");

app.use(cors());
app.use(express.json());
app.use(express.static(pastaFrontend));

// ===================================
// USUÁRIOS INICIAIS
// ===================================

const usuariosIniciais = [
    { id: 1, usuario: "admin", senha: "123", perfil: "admin" },
    { id: 2, usuario: "atendimento", senha: "123", perfil: "atendimento" },
    { id: 3, usuario: "triagem", senha: "123", perfil: "triagem" },
    { id: 4, usuario: "medico", senha: "123", perfil: "medico" },
    { id: 5, usuario: "almoxarifado", senha: "123", perfil: "almoxarifado" }
];

// ===================================
// CATÁLOGO INICIAL DE MEDICAMENTOS
// ===================================

const catalogoInicial = [
    ["Dipirona", "Analgesico/Antipiretico", "comprimidos"],
    ["Paracetamol", "Analgesico/Antipiretico", "comprimidos"],
    ["Ácido acetilsalicílico", "Analgesico/Antipiretico", "comprimidos"],
    ["Ibuprofeno", "Anti-inflamatorio", "comprimidos"],
    ["Naproxeno", "Anti-inflamatorio", "comprimidos"],
    ["Amoxicilina", "Antibiotico", "capsulas"],
    ["Azitromicina", "Antibiotico", "comprimidos"],
    ["Cefalexina", "Antibiotico", "capsulas"],
    ["Loratadina", "Antialergico", "comprimidos"],
    ["Cetirizina", "Antialergico", "comprimidos"],
    ["Omeprazol", "Protetor gastrico", "capsulas"],
    ["Pantoprazol", "Protetor gastrico", "comprimidos"],
    ["Simeticona", "Antiespasmodico", "comprimidos"],
    ["Butilbrometo de escopolamina", "Antiespasmodico", "comprimidos"],
    ["Ondansetrona", "Antiemetico", "comprimidos"],
    ["Metoclopramida", "Antiemetico", "comprimidos"],
    ["Soro fisiológico", "Solucao", "frascos"],
    ["Solução de glicose", "Solucao", "frascos"],
    ["Vitamina C", "Vitamina/suplemento", "comprimidos"],
    ["Complexo B", "Vitamina/suplemento", "comprimidos"],
    ["Álcool 70%", "Geral", "frascos"],
    ["Água oxigenada", "Geral", "frascos"]
];

function criarCatalogo() {
    return catalogoInicial.map((item, indice) => ({
        id: indice + 1,
        nome: item[0],
        categoria: item[1],
        unidade: item[2],
        quantidade: 0
    }));
}

// ===================================
// SALVAR DADOS
// ===================================

function salvarDados(dados) {
    fs.writeFileSync(
        arquivoDados,
        JSON.stringify(dados, null, 2),
        "utf8"
    );
}

// ===================================
// LER E INICIALIZAR BANCO DE DADOS
// ===================================

function lerDados() {
    let dados;

    try {
        if (!fs.existsSync(arquivoDados)) {
            dados = {
                pacientes: [],
                usuarios: usuariosIniciais,
                estoque: criarCatalogo(),
                proximoId: 1,
                proximoUsuarioId: usuariosIniciais.length + 1,
                proximoEstoqueId: catalogoInicial.length + 1,
                catalogoInicializado: true
            };

            salvarDados(dados);
            return dados;
        }

        dados = JSON.parse(
            fs.readFileSync(arquivoDados, "utf8")
        );

        dados.pacientes = Array.isArray(dados.pacientes)
            ? dados.pacientes
            : [];

        dados.usuarios = Array.isArray(dados.usuarios)
            ? dados.usuarios
            : usuariosIniciais;

        if (!dados.usuarios.some(u =>
            u.usuario?.toLowerCase() === "almoxarifado"
        )) {
            dados.usuarios.push({
                id: Math.max(
                    0,
                    ...dados.usuarios.map(u => Number(u.id) || 0)
                ) + 1,
                usuario: "almoxarifado",
                senha: "123",
                perfil: "almoxarifado"
            });
        }

        dados.proximoId = Number(dados.proximoId) || 1;

        dados.proximoUsuarioId =
            Number(dados.proximoUsuarioId) ||
            Math.max(
                0,
                ...dados.usuarios.map(u => Number(u.id) || 0)
            ) + 1;

        // CORREÇÃO PRINCIPAL:
        // Se o estoque estiver vazio, adiciona o catálogo inicial.
        if (
            !Array.isArray(dados.estoque) ||
            dados.estoque.length === 0
        ) {
            dados.estoque = criarCatalogo();
            dados.catalogoInicializado = true;
        }

        // Garante os campos necessários de cada medicamento.
        dados.estoque = dados.estoque.map((m, indice) => ({
            id: Number(m.id) || indice + 1,
            nome: m.nome || "Medicamento",
            categoria: m.categoria || "Geral",
            unidade: m.unidade || "unidades",
            quantidade: Number(m.quantidade) || 0
        }));

        dados.proximoEstoqueId = Math.max(
            Number(dados.proximoEstoqueId) || 1,
            Math.max(
                0,
                ...dados.estoque.map(m => Number(m.id) || 0)
            ) + 1
        );

        salvarDados(dados);

        return dados;

    } catch (erro) {
        console.error("Erro ao ler o banco:", erro);
        throw new Error("Não foi possível ler o arquivo db.json.");
    }
}

// ===================================
// PÁGINA INICIAL
// ===================================

app.get("/", (req, res) => {
    res.sendFile(
        path.join(pastaFrontend, "index.html")
    );
});

// ===================================
// LOGIN
// ===================================

app.post("/api/login", (req, res) => {
    const { usuario, senha } = req.body;
    const dados = lerDados();

    const encontrado = dados.usuarios.find(u =>
        u.usuario.toLowerCase() ===
        String(usuario || "").trim().toLowerCase() &&
        u.senha === senha
    );

    if (!encontrado) {
        return res.status(401).json({
            mensagem: "Usuário ou senha incorretos."
        });
    }

    res.json({
        usuario: encontrado.usuario,
        perfil: encontrado.perfil
    });
});

// ===================================
// PACIENTES - LISTAR
// ===================================

app.get("/api/pacientes", (req, res) => {
    res.json(lerDados().pacientes);
});

// ===================================
// PACIENTES - CADASTRAR
// ===================================

app.post("/api/pacientes", (req, res) => {
    const { nome, documento, atendimento } = req.body;

    if (!nome || !documento || !atendimento) {
        return res.status(400).json({
            mensagem: "Preencha todos os campos."
        });
    }

    const dados = lerDados();

    const paciente = {
        id: dados.proximoId,
        nome: nome.trim(),
        documento: documento.trim(),
        atendimento,
        status: "Aguardando triagem",
        prioridade: "Não avaliada",
        observacao: "",
        criadoEm: new Date().toLocaleString("pt-BR")
    };

    dados.pacientes.push(paciente);
    dados.proximoId++;

    salvarDados(dados);

    res.status(201).json(paciente);
});

// ===================================
// TRIAGEM
// ===================================

app.patch("/api/pacientes/:id/triagem", (req, res) => {
    const dados = lerDados();

    const paciente = dados.pacientes.find(
        p => p.id === Number(req.params.id)
    );

    if (!paciente) {
        return res.status(404).json({
            mensagem: "Paciente não encontrado."
        });
    }

    const { prioridade, observacao } = req.body;

    if (!prioridade) {
        return res.status(400).json({
            mensagem: "Escolha uma prioridade."
        });
    }

    paciente.prioridade = prioridade;
    paciente.observacao = observacao || "";
    paciente.status = "Aguardando médico";

    salvarDados(dados);

    res.json(paciente);
});

// ===================================
// CONSULTA MÉDICA
// ===================================

app.patch("/api/pacientes/:id/consulta", (req, res) => {
    const dados = lerDados();

    const paciente = dados.pacientes.find(
        p => p.id === Number(req.params.id)
    );

    if (!paciente) {
        return res.status(404).json({
            mensagem: "Paciente não encontrado."
        });
    }

    paciente.status = "Atendimento concluído";

    salvarDados(dados);

    res.json(paciente);
});

// ===================================
// EXCLUIR PACIENTE
// ===================================

app.delete("/api/pacientes/:id", (req, res) => {
    const dados = lerDados();
    const quantidadeAntes = dados.pacientes.length;

    dados.pacientes = dados.pacientes.filter(
        p => p.id !== Number(req.params.id)
    );

    if (dados.pacientes.length === quantidadeAntes) {
        return res.status(404).json({
            mensagem: "Registro não encontrado."
        });
    }

    salvarDados(dados);

    res.json({
        mensagem: "Registro excluído."
    });
});

// ===================================
// RESUMO
// ===================================

app.get("/api/resumo", (req, res) => {
    const pacientes = lerDados().pacientes;

    res.json({
        total: pacientes.length,

        triagem: pacientes.filter(
            p => p.status === "Aguardando triagem"
        ).length,

        medico: pacientes.filter(
            p => p.status === "Aguardando médico"
        ).length,

        concluidos: pacientes.filter(
            p => p.status === "Atendimento concluído"
        ).length
    });
});

// ===================================
// USUÁRIOS - LISTAR
// ===================================

app.get("/api/usuarios", (req, res) => {
    const usuarios = lerDados().usuarios;

    res.json(
        usuarios.map(u => ({
            id: u.id,
            usuario: u.usuario,
            perfil: u.perfil
        }))
    );
});

// ===================================
// USUÁRIOS - CADASTRAR
// ===================================

app.post("/api/usuarios", (req, res) => {
    const { usuario, senha, perfil } = req.body;

    if (!usuario || !senha || !perfil) {
        return res.status(400).json({
            mensagem: "Preencha todos os campos."
        });
    }

    const perfisPermitidos = [
        "admin",
        "atendimento",
        "triagem",
        "medico",
        "almoxarifado"
    ];

    if (!perfisPermitidos.includes(perfil)) {
        return res.status(400).json({
            mensagem: "Perfil inválido."
        });
    }

    const dados = lerDados();
    const nomeUsuario = usuario.trim().toLowerCase();

    if (
        dados.usuarios.some(
            u => u.usuario.toLowerCase() === nomeUsuario
        )
    ) {
        return res.status(409).json({
            mensagem: "Esse usuário já existe."
        });
    }

    const novoUsuario = {
        id: dados.proximoUsuarioId++,
        usuario: nomeUsuario,
        senha,
        perfil
    };

    dados.usuarios.push(novoUsuario);

    salvarDados(dados);

    res.status(201).json({
        id: novoUsuario.id,
        usuario: novoUsuario.usuario,
        perfil: novoUsuario.perfil
    });
});

// ===================================
// USUÁRIOS - EXCLUIR
// ===================================

app.delete("/api/usuarios/:id", (req, res) => {
    const dados = lerDados();
    const id = Number(req.params.id);

    const usuario = dados.usuarios.find(
        u => u.id === id
    );

    if (!usuario) {
        return res.status(404).json({
            mensagem: "Usuário não encontrado."
        });
    }

    if (usuario.perfil === "admin") {
        return res.status(400).json({
            mensagem: "Não é permitido excluir o administrador."
        });
    }

    dados.usuarios = dados.usuarios.filter(
        u => u.id !== id
    );

    salvarDados(dados);

    res.json({
        mensagem: "Usuário excluído com sucesso."
    });
});

// ===================================
// ALMOXARIFADO - LISTAR ESTOQUE
// ===================================

app.get("/estoque", (req, res) => {
    try {
        const dados = lerDados();
        res.json(dados.estoque);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({
            erro: "Erro ao carregar o estoque."
        });
    }
});

// ===================================
// ALMOXARIFADO - CADASTRAR MEDICAMENTO
// ===================================

app.post("/estoque", (req, res) => {
    const { nome, quantidade, unidade, categoria } = req.body;
    const qtd = Number(quantidade);

    if (!nome || !String(nome).trim()) {
        return res.status(400).json({
            erro: "Informe o nome do medicamento."
        });
    }

    if (!Number.isInteger(qtd) || qtd <= 0) {
        return res.status(400).json({
            erro: "Informe uma quantidade válida."
        });
    }

    if (!unidade || !categoria) {
        return res.status(400).json({
            erro: "Informe unidade e categoria."
        });
    }

    const dados = lerDados();

    const nomeNormalizado = String(nome)
        .trim()
        .toLowerCase();

    const existente = dados.estoque.find(m =>
        m.nome.trim().toLowerCase() === nomeNormalizado
    );

    if (existente) {
        return res.status(409).json({
            erro: "Esse medicamento já está cadastrado. Use a opção Repor existente."
        });
    }

    const medicamento = {
        id: dados.proximoEstoqueId++,
        nome: String(nome).trim(),
        quantidade: qtd,
        unidade,
        categoria
    };

    dados.estoque.push(medicamento);

    salvarDados(dados);

    res.status(201).json({
        mensagem: "Medicamento cadastrado com sucesso!",
        medicamento
    });
});

// ===================================
// ALMOXARIFADO - EDITAR OU REPOR
// ===================================

app.patch("/estoque/:id", (req, res) => {
    const dados = lerDados();

    const medicamento = dados.estoque.find(
        m => m.id === Number(req.params.id)
    );

    if (!medicamento) {
        return res.status(404).json({
            erro: "Medicamento não encontrado."
        });
    }

    const quantidade = Number(req.body.quantidade);

    if (!Number.isInteger(quantidade)) {
        return res.status(400).json({
            erro: "Quantidade inválida."
        });
    }

    const novaQuantidade =
        Number(medicamento.quantidade) + quantidade;

    if (novaQuantidade < 0) {
        return res.status(400).json({
            erro: "O estoque não pode ficar negativo."
        });
    }

    medicamento.quantidade = novaQuantidade;

    salvarDados(dados);

    res.json({
        mensagem: "Estoque atualizado!",
        medicamento
    });
});

// ===================================
// ALMOXARIFADO - EXCLUIR MEDICAMENTO
// ===================================

app.delete("/estoque/:id", (req, res) => {
    const dados = lerDados();
    const id = Number(req.params.id);

    const tamanhoAnterior = dados.estoque.length;

    dados.estoque = dados.estoque.filter(
        m => m.id !== id
    );

    if (dados.estoque.length === tamanhoAnterior) {
        return res.status(404).json({
            erro: "Medicamento não encontrado."
        });
    }

    salvarDados(dados);

    res.json({
        mensagem: "Medicamento removido com sucesso."
    });
});

// ===================================
// INICIAR SERVIDOR
// ===================================

app.listen(PORTA, () => {
    console.log(
        `Sentinela funcionando em http://localhost:${PORTA}`
    );
});


