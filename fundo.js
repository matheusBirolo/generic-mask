/* Generic Mask - estado inicial, selo ON no icone, atalho Alt+Shift+M e menu do botao direito */
var CATS_PADRAO = {pessoa: true, empresa: true, local: true, documento: true, contato: true, placa: true, produto: true, logo: true,
                   bancario: true, credencial: true, nascimento: true, valor: false};
var PADRAO = {ativo: false, cat: CATS_PADRAO, regras: [], termos: "", sites: [], protege: true, conferir: false};

/* Rede: com mascara + bloqueio ligados, o Chrome barra GET de gravacao para os sites do ERP
   (frame, imagem, endereco digitado); POST e barrado no protege.js, que le o corpo */
var VERBOS = ["grava", "gravar", "salva", "salvar", "inclui", "incluir", "exclui", "excluir", "altera", "alterar",
              "deleta", "deletar", "confirma", "confirmar", "efetiva", "efetivar", "estorna", "estornar",
              "aprova", "aprovar", "encerra", "encerrar", "reabre", "reabrir", "cancela", "cancelar",
              "remove", "remover", "importa", "importar", "set", "insert", "update", "delete"];
var NOMES_ACAO = "[?&](?:v?(?:acao|opcao|modo|proc|operacao)|vpad_proc|vtipo_acao)=";
var TIPOS = ["main_frame", "sub_frame", "stylesheet", "script", "image", "font", "object", "xmlhttprequest",
             "ping", "csp_report", "media", "websocket", "other"];
var ID_REDE = 100;

/* Uma regra por forma: o Chrome limita cada regex a 2KB compilada */
function fregexesRede(vverbo) {
    var vini = vverbo.charAt(0), vresto = vverbo.substring(1);
    var vcaixa = "[" + vini + vini.toUpperCase() + "]" + vresto;
    var vmai = vverbo.toUpperCase();
    var vfimMin = "(?:[^a-z]|$)", vfimMai = "(?:[^A-Z]|$)";
    return ["=z?p(?:_" + vcaixa + "|" + vini.toUpperCase() + vresto + ")" + vfimMin,
            "=z?p_" + vmai + vfimMai,
            NOMES_ACAO + vcaixa + vfimMin,
            NOMES_ACAO + vmai + vfimMai];
}

var vredeRodando = false;
var vredeDeNovo  = false;

/* Em fila: duas atualizacoes ao mesmo tempo colidem no id da regra e a segunda e perdida */
function fbloqueioRede() {
    if (vredeRodando) { vredeDeNovo = true; return; }
    vredeRodando = true;

    chrome.storage.local.get(["ativo", "protege", "sites"], function (vr) {
        var vhosts = (vr.sites || []).map(function (s) { try { return new URL(s).hostname; } catch (e) { return ""; } }).filter(Boolean);
        var vnovas = [];

        if (vr.ativo && vr.protege !== false && vhosts.length > 0) {
            VERBOS.forEach(function (v) {
                fregexesRede(v).forEach(function (vre) {
                    vnovas.push({id: ID_REDE + vnovas.length, priority: 1, action: {type: "block"},
                                 condition: {regexFilter: vre, isUrlFilterCaseSensitive: true,
                                             requestDomains: vhosts, resourceTypes: TIPOS}});
                });
            });
        }

        chrome.declarativeNetRequest.getSessionRules(function (vatuais) {
            chrome.declarativeNetRequest.updateSessionRules({
                removeRuleIds: (vatuais || []).map(function (r) { return r.id; }),
                addRules: vnovas
            }, function () {
                void chrome.runtime.lastError;
                vredeRodando = false;
                if (vredeDeNovo) { vredeDeNovo = false; fbloqueioRede(); }
            });
        });
    });
}

function fbadge(vativo) {
    chrome.action.setBadgeText({text: vativo ? "ON" : ""});
    chrome.action.setBadgeBackgroundColor({color: "#ff4500"});
    chrome.action.setTitle({title: "Generic Mask: " + (vativo ? "LIGADO" : "desligado") + " (Alt+Shift+M)"});
}

function falterna() {
    chrome.storage.local.get("ativo", function (vr) { chrome.storage.local.set({ativo: !vr.ativo}); });
}

function fsincronizaMenus() {
    chrome.storage.local.get(["ativo", "conferir", "protege"], function (vr) {
        var vfim = function () { void chrome.runtime.lastError; };
        chrome.contextMenus.update("alternar", {title: (vr.ativo ? "Desligar a m\u00e1scara" : "Ligar a m\u00e1scara") + "  (Alt+Shift+M)"}, vfim);
        chrome.contextMenus.update("conferir", {checked: !!vr.conferir}, vfim);
        chrome.contextMenus.update("protege", {checked: vr.protege !== false}, vfim);
    });
}

function fcriaMenus() {
    chrome.contextMenus.removeAll(function () {
        var vtodos = ["all"];
        chrome.contextMenus.create({id: "raiz", title: "Generic Mask", contexts: vtodos});
        chrome.contextMenus.create({id: "mascarar", parentId: "raiz", title: "Mascarar isto (campo, coluna inteira ou imagem)", contexts: vtodos});
        chrome.contextMenus.create({id: "naoMascarar", parentId: "raiz", title: "N\u00e3o mascarar isto (mostrar o real)", contexts: vtodos});
        chrome.contextMenus.create({id: "sep1", parentId: "raiz", type: "separator", contexts: vtodos});
        chrome.contextMenus.create({id: "conferir", parentId: "raiz", type: "checkbox", title: "Destacar o que foi trocado", contexts: vtodos});
        chrome.contextMenus.create({id: "protege", parentId: "raiz", type: "checkbox", title: "Bloquear grava\u00e7\u00e3o", contexts: vtodos});
        chrome.contextMenus.create({id: "sep2", parentId: "raiz", type: "separator", contexts: vtodos});
        chrome.contextMenus.create({id: "alternar", parentId: "raiz", title: "Ligar/desligar a m\u00e1scara", contexts: vtodos});
        fsincronizaMenus();
    });
}

chrome.runtime.onInstalled.addListener(function () {
    chrome.storage.local.get(Object.keys(PADRAO), function (vr) {
        var vnovo = {};
        for (var k in PADRAO) { if (vr[k] === undefined) { vnovo[k] = PADRAO[k]; } }
        chrome.storage.local.set(vnovo, function () { fcriaMenus(); fbloqueioRede(); });
        fbadge(vr.ativo === undefined ? PADRAO.ativo : !!vr.ativo);
    });
});

chrome.runtime.onStartup.addListener(function () {
    chrome.storage.local.get("ativo", function (vr) { fbadge(!!vr.ativo); });
    fcriaMenus();
    fbloqueioRede();
});

chrome.commands.onCommand.addListener(function (vcmd) {
    if (vcmd == "alternar-mascara") { falterna(); }
});

chrome.contextMenus.onClicked.addListener(function (vinfo, vtab) {
    var vid = vinfo.menuItemId;

    if (vid == "alternar") { falterna(); return; }

    if (vid == "conferir" || vid == "protege") {
        var vgrava = {};
        vgrava[vid] = !!vinfo.checked;
        chrome.storage.local.set(vgrava);
        return;
    }

    if ((vid == "mascarar" || vid == "naoMascarar") && vtab && vtab.id >= 0) {
        chrome.tabs.sendMessage(vtab.id, {mascaraMenu: vid}, {frameId: vinfo.frameId || 0}, function () { void chrome.runtime.lastError; });
    }
});

chrome.storage.onChanged.addListener(function (vmud, varea) {
    if (varea != "local") { return; }
    if (vmud.ativo) { fbadge(!!vmud.ativo.newValue); }
    if (vmud.ativo || vmud.conferir || vmud.protege) { fsincronizaMenus(); }
    if (vmud.ativo || vmud.protege || vmud.sites) { fbloqueioRede(); }
});
