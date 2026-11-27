
const API = "/api/pacientes";

// ===================================
// FUNÇÕES GERAIS
// ===================================

async function requisicao(url, opcoes = {}) {
    const resposta = await fetch(url, opcoes);
    const dados = await resposta.json().catch(() => ({}));

    if (!resposta.ok) {
        throw new Error(
            dados.mensagem || dados.erro || "Ocorreu um erro."
        );
    }

    return dados;
}

async function enviarDados(url, metodo, dados) {
    return requisicao(url, {
        method: metodo,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(dados)
    });
}

async function buscarPacientes() {
    return requisicao(API);
}

function mostrarMensagem(id, texto, erro = false) {
    const elemento = document.getElementById(id);

    if (!elemento) return;

    elemento.textContent = texto;
    elemento.className = erro
        ? "mensagem erro"
        : "mensagem";
}

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, caractere => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caractere]);
}

function sair() {
    localStorage.removeItem("sentinelaUsuario");
    window.location.href = "/";
}

// ===================================
// LOGIN
// ===================================

const formLogin = document.getElementById("form-login");

if (formLogin) {
    formLogin.addEventListener("submit", async evento => {
        evento.preventDefault();

        const usuario = document.getElementById("usuario").value.trim();
        const senha = document.getElementById("senha").value;

        try {
            const resultado = await enviarDados(
                "/api/login",
                "POST",
                { usuario, senha }
            );

            localStorage.setItem(
                "sentinelaUsuario",
                JSON.stringify(resultado)
            );

            const paginas = {
                admin: "/painel.html",
                atendimento: "/atendimento.html",
                triagem: "/triagem.html",
                medico: "/medico.html",
                almoxarifado: "/almoxerifado.html"
            };

            window.location.href = paginas[resultado.perfil] || "/";

        } catch (erro) {
            mostrarMensagem("mensagem-login", erro.message, true);
        }
    });
}

// ===================================
// VERIFICAR USUÁRIO
// ===================================

function obterUsuario() {
    try {
        return JSON.parse(
            localStorage.getItem("sentinelaUsuario")
        );
    } catch {
        return null;
    }
}

function verificarAdmin() {
    const usuario = obterUsuario();

    if (!usuario || usuario.perfil !== "admin") {
        window.location.href = "/";
        return false;
    }

    return true;
}

// ===================================
// RESUMO DO PAINEL
// ===================================

async function carregarResumo() {
    try {
        const resumo = await requisicao("/api/resumo");

        ["total", "triagem", "medico", "concluidos"].forEach(chave => {
            const elemento = document.getElementById(chave);

            if (elemento) {
                elemento.textContent = resumo[chave] ?? 0;
            }
        });

    } catch (erro) {
        console.error("Erro no resumo:", erro);
    }
}

// ===================================
// ATENDIMENTO
// ===================================

const formPaciente = document.getElementById("form-paciente");

if (formPaciente) {
    formPaciente.addEventListener("submit", async evento => {
        evento.preventDefault();

        const paciente = {
            nome: document.getElementById("nome").value.trim(),
            documento: document.getElementById("documento").value.trim(),
            atendimento: document.getElementById("tipo-atendimento").value
        };

        try {
            await enviarDados(API, "POST", paciente);

            formPaciente.reset();

            mostrarMensagem(
                "mensagem-cadastro",
                "Paciente cadastrado com sucesso!"
            );

            await carregarAtendimento();

        } catch (erro) {
            mostrarMensagem(
                "mensagem-cadastro",
                erro.message,
                true
            );
        }
    });
}

async function carregarAtendimento() {
    const corpo = document.getElementById("lista-atendimento");

    if (!corpo) return;

    try {
        const pacientes = await buscarPacientes();

        corpo.innerHTML = pacientes.map(p => `
            <tr>
                <td>${p.id}</td>
                <td>${escapar(p.nome)}</td>
                <td>${escapar(p.atendimento)}</td>
                <td>${escapar(p.status)}</td>
            </tr>
        `).join("") ||
        '<tr><td colspan="4">Nenhum paciente cadastrado.</td></tr>';

    } catch (erro) {
        corpo.innerHTML =
            '<tr><td colspan="4">Erro ao carregar pacientes.</td></tr>';

        console.error(erro);
    }
}

// ===================================
// TRIAGEM
// ===================================

async function carregarTriagem() {
    const corpo = document.getElementById("lista-triagem");

    if (!corpo) return;

    try {
        const pacientes = await buscarPacientes();

        const fila = pacientes.filter(
            p => p.status === "Aguardando triagem"
        );

        corpo.innerHTML = fila.map(p => `
            <tr>
                <td>${escapar(p.nome)}</td>
                <td>${escapar(p.atendimento)}</td>
                <td>
                    <select id="prioridade-${p.id}">
                        <option value="Baixa">Baixa</option>
                        <option value="Moderada">Moderada</option>
                        <option value="Alta">Alta</option>
                    </select>
                </td>
                <td>
                    <input
                        id="observacao-${p.id}"
                        placeholder="Observação curta"
                    >
                </td>
                <td>
                    <button type="button" onclick="enviarParaMedico(${p.id})">
                        Enviar ao médico
                    </button>
                </td>
            </tr>
        `).join("") ||
        '<tr><td colspan="5">Não há pacientes aguardando triagem.</td></tr>';

    } catch (erro) {
        corpo.innerHTML =
            '<tr><td colspan="5">Erro ao carregar pacientes.</td></tr>';

        console.error(erro);
    }
}

async function enviarParaMedico(id) {
    const prioridade = document.getElementById(`prioridade-${id}`).value;

    const observacao = document
        .getElementById(`observacao-${id}`)
        .value.trim();

    try {
        await enviarDados(
            `${API}/${id}/triagem`,
            "PATCH",
            { prioridade, observacao }
        );

        await carregarTriagem();

    } catch (erro) {
        alert(erro.message);
    }
}

// ===================================
// MÉDICO
// ===================================

async function carregarMedico() {
    const corpo = document.getElementById("lista-medico");
    const concluidos = document.getElementById("lista-concluidos");

    if (!corpo || !concluidos) return;

    try {
        const pacientes = await buscarPacientes();

        const fila = pacientes.filter(
            p => p.status === "Aguardando médico"
        );

        const finalizados = pacientes.filter(
            p => p.status === "Atendimento concluído"
        );

        corpo.innerHTML = fila.map(p => `
            <tr>
                <td>${escapar(p.nome)}</td>
                <td>${escapar(p.atendimento)}</td>
                <td>${escapar(p.prioridade)}</td>
                <td>${escapar(p.observacao || "-")}</td>
                <td>
                    <button type="button" onclick="concluirConsulta(${p.id})">
                        Concluir
                    </button>
                </td>
            </tr>
        `).join("") ||
        '<tr><td colspan="5">Nenhum paciente na fila médica.</td></tr>';

        concluidos.innerHTML = finalizados.map(p => `
            <tr>
                <td>${escapar(p.nome)}</td>
                <td>${escapar(p.atendimento)}</td>
                <td>${escapar(p.status)}</td>
            </tr>
        `).join("") ||
        '<tr><td colspan="3">Nenhum atendimento concluído.</td></tr>';

    } catch (erro) {
        corpo.innerHTML =
            '<tr><td colspan="5">Erro ao carregar pacientes.</td></tr>';

        console.error(erro);
    }
}

async function concluirConsulta(id) {
    try {
        await enviarDados(
            `${API}/${id}/consulta`,
            "PATCH",
            {}
        );

        await carregarMedico();

    } catch (erro) {
        alert(erro.message);
    }
}

// ===================================
// PAINEL DE TV
// ===================================

async function carregarTV() {
    const area = document.getElementById("fila-tv");

    if (!area) return;

    try {
        const pacientes = await buscarPacientes();

        const fila = pacientes.filter(
            p => p.status === "Aguardando médico"
        );

        area.innerHTML = fila.map(p => `
            <article class="chamada">
                <span>Paciente</span>
                <h3>${escapar(p.nome)}</h3>
                <p>${escapar(p.atendimento)}</p>
                <strong>Prioridade: ${escapar(p.prioridade)}</strong>
            </article>
        `).join("") ||
        '<p class="vazio">Nenhum paciente aguardando chamada.</p>';

    } catch (erro) {
        area.innerHTML =
            '<p class="vazio">Não foi possível carregar a fila.</p>';

        console.error(erro);
    }
}

// ===================================
// ADMINISTRADOR
// ===================================

async function carregarUsuarios() {
    const corpo = document.getElementById("lista-usuarios");

    if (!corpo) return;

    try {
        const usuarios = await requisicao("/api/usuarios");

        corpo.innerHTML = usuarios.map(u => `
            <tr>
                <td>${u.id}</td>
                <td>${escapar(u.usuario)}</td>
                <td>${escapar(u.perfil)}</td>
                <td>
                    ${
                        u.perfil === "admin"
                        ? "Principal"
                        : `<button type="button" onclick="excluirUsuario(${u.id})">Excluir</button>`
                    }
                </td>
            </tr>
        `).join("") ||
        '<tr><td colspan="4">Nenhum usuário cadastrado.</td></tr>';

    } catch (erro) {
        corpo.innerHTML =
            '<tr><td colspan="4">Erro ao carregar usuários.</td></tr>';

        console.error(erro);
    }
}

const formUsuario = document.getElementById("form-usuario");

if (formUsuario) {
    formUsuario.addEventListener("submit", async evento => {
        evento.preventDefault();

        if (!verificarAdmin()) return;

        const usuario = document.getElementById("novo-usuario").value.trim();
        const senha = document.getElementById("nova-senha").value;
        const perfil = document.getElementById("perfil-usuario").value;

        try {
            await enviarDados("/api/usuarios", "POST", {
                usuario,
                senha,
                perfil
            });

            formUsuario.reset();

            mostrarMensagem(
                "mensagem-admin",
                "Usuário cadastrado com sucesso!"
            );

            await carregarUsuarios();

        } catch (erro) {
            mostrarMensagem("mensagem-admin", erro.message, true);
        }
    });

    if (obterUsuario()?.perfil === "admin") {
        carregarResumo();
        carregarUsuarios();
    }
}

async function excluirUsuario(id) {
    if (!verificarAdmin()) return;

    if (!confirm("Deseja realmente excluir este usuário?")) {
        return;
    }

    try {
        await requisicao(`/api/usuarios/${id}`, {
            method: "DELETE"
        });

        mostrarMensagem(
            "mensagem-admin",
            "Usuário excluído com sucesso!"
        );

        await carregarUsuarios();

    } catch (erro) {
        mostrarMensagem("mensagem-admin", erro.message, true);
    }
}

// ===================================
// INICIALIZAÇÃO
// ===================================

document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("lista-atendimento")) {
        carregarAtendimento();
    }

    if (document.getElementById("lista-triagem")) {
        carregarTriagem();
    }

    if (document.getElementById("lista-medico")) {
        carregarMedico();
    }

    if (document.getElementById("fila-tv")) {
        carregarTV();
        setInterval(carregarTV, 5000);
    }
});

