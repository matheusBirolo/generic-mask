/* Generic Mask - estado inicial, selo ON no icone, atalho Alt+Shift+M e menu do botao direito */
var CATS_PADRAO = {pessoa: true, empresa: true, local: true, documento: true, contato: true, placa: true, produto: false, logo: true,
                   bancario: true, credencial: true, nascimento: true, valor: false};
var PADRAO = {ativo: false, cat: CATS_PADRAO, regras: [], termos: "", sites: [], protege: true, conferir: false, arquivos: true};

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
var METODOS_ENVIO = ["put", "patch", "delete"];

function fliberaSessao() {
    try { chrome.storage.session.setAccessLevel({accessLevel: "TRUSTED_AND_UNTRUSTED_CONTEXTS"}, function () { void chrome.runtime.lastError; }); } catch (e) {}
}

fliberaSessao();

function fnomesParaSessao(vall) {
    var vnomes = {};
    for (var k in vall) { if (k.indexOf("n:") == 0) { vnomes[k] = vall[k]; } }
    var vchaves = Object.keys(vnomes);
    if (vchaves.length == 0) { return; }
    chrome.storage.session.set(vnomes, function () {
        void chrome.runtime.lastError;
        chrome.storage.local.remove(vchaves);
    });
}

function fdesligaProdutoUmaVez(vall) {
    if (vall.migradoProduto) { return; }
    var vcat = Object.assign({}, CATS_PADRAO, vall.cat || {});
    vcat.produto = false;
    chrome.storage.local.set({cat: vcat, migradoProduto: true});
}

chrome.storage.local.get(null, function (vall) {
    fnomesParaSessao(vall);
    fdesligaProdutoUmaVez(vall);
});

var vregRodando = false;
var vregDeNovo  = false;
var vregAvisar  = [];

function fpadraoSite(vsite) {
    try { return new URL(vsite).origin + "/*"; } catch (e) { return ""; }
}

function fsitesComPermissao(vsites, vfim) {
    var vpadroes = (vsites || []).map(fpadraoSite).filter(Boolean);
    var vaceitos = [];
    var vfalta = vpadroes.length;
    if (vfalta == 0) { vfim(vaceitos); return; }
    vpadroes.forEach(function (vp) {
        chrome.permissions.contains({origins: [vp]}, function (vtem) {
            void chrome.runtime.lastError;
            if (vtem) { vaceitos.push(vp); }
            if (--vfalta == 0) { vfim(vaceitos); }
        });
    });
}

function fregistraScripts(vdepois) {
    if (vdepois) { vregAvisar.push(vdepois); }
    if (vregRodando) { vregDeNovo = true; return; }
    vregRodando = true;

    var vfim = function () {
        void chrome.runtime.lastError;
        vregRodando = false;
        if (vregDeNovo) { vregDeNovo = false; fregistraScripts(); return; }
        var vlista = vregAvisar;
        vregAvisar = [];
        vlista.forEach(function (f) { f(); });
    };

    chrome.storage.local.get("sites", function (vr) {
        fsitesComPermissao(vr.sites, function (vpadroes) {
            chrome.scripting.getRegisteredContentScripts(function (vatuais) {
                void chrome.runtime.lastError;
                vatuais = vatuais || [];
                var vids = vatuais.map(function (s) { return s.id; });
                var vchave = vpadroes.slice().sort().join(" ");
                var viguais = vatuais.length == 2 && vatuais.every(function (s) { return (s.matches || []).slice().sort().join(" ") == vchave; });
                if (vpadroes.length > 0 && viguais) { vfim(); return; }
                var fregistra = function () {
                    void chrome.runtime.lastError;
                    if (vpadroes.length == 0) { vfim(); return; }
                    chrome.scripting.registerContentScripts([
                        {id: "gm-protege", js: ["protege.js"], matches: vpadroes, allFrames: true, matchOriginAsFallback: true,
                         runAt: "document_start", world: "MAIN"},
                        {id: "gm-mascara", js: ["mascara.js"], matches: vpadroes, allFrames: true, matchOriginAsFallback: true,
                         runAt: "document_start"}
                    ], vfim);
                };
                if (vids.length > 0) { chrome.scripting.unregisterContentScripts({ids: vids}, fregistra); }
                else { fregistra(); }
            });
        });
    });
}

function frecarregaAbas(vorigens) {
    chrome.tabs.query({url: vorigens.map(function (o) { return o + "/*"; })}, function (vabas) {
        void chrome.runtime.lastError;
        (vabas || []).forEach(function (t) { chrome.tabs.reload(t.id); });
    });
}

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
            vnovas.push({id: ID_REDE + vnovas.length, priority: 1, action: {type: "block"},
                         condition: {requestMethods: METODOS_ENVIO, requestDomains: vhosts, resourceTypes: TIPOS}});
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

var vpiscaTimer = null;
var vpiscaFase = false;
var vpiscaGeracao = 0;
var vicones = null;

function fdesenhaIcone(vtam) {
    return fetch(chrome.runtime.getURL("icones/gm-" + vtam + ".png"))
        .then(function (vr) { return vr.blob(); })
        .then(function (vb) { return createImageBitmap(vb); })
        .then(function (vimg) {
            var vtela = new OffscreenCanvas(vtam, vtam);
            var vctx = vtela.getContext("2d");
            vctx.drawImage(vimg, 0, 0, vtam, vtam);
            var vnormal = vctx.getImageData(0, 0, vtam, vtam);
            var valerta = vctx.getImageData(0, 0, vtam, vtam);
            var vpx = valerta.data;
            for (var vi = 0; vi < vpx.length; vi += 4) {
                var vr = vpx[vi], vb = vpx[vi + 2];
                var vazul = Math.max(0, vb - vr) / 255;
                vpx[vi] = Math.min(255, vb + vazul * 120);
                vpx[vi + 1] = Math.max(0, vpx[vi + 1] - vazul * 60);
                vpx[vi + 2] = Math.max(0, vr - vazul * 80);
            }
            return {tam: vtam, normal: vnormal, alerta: valerta};
        });
}

function fcarregaIcones(vfim) {
    if (vicones) { vfim(vicones); return; }
    Promise.all([16, 32].map(fdesenhaIcone)).then(function (vlista) {
        vicones = {normal: {}, alerta: {}};
        vlista.forEach(function (vi) {
            vicones.normal[vi.tam] = vi.normal;
            vicones.alerta[vi.tam] = vi.alerta;
        });
        vfim(vicones);
    }).catch(function () { vfim(null); });
}

function fpiscaSelo() {
    vpiscaFase = !vpiscaFase;
    chrome.action.setIcon({imageData: vpiscaFase ? vicones.normal : vicones.alerta});
}

function fbadge(vativo) {
    var vgeracao = ++vpiscaGeracao;
    clearInterval(vpiscaTimer);
    vpiscaTimer = null;
    vpiscaFase = false;
    chrome.action.setBadgeText({text: ""});
    chrome.action.setTitle({title: "Generic Mask: prote\u00e7\u00e3o " + (vativo ? "ativa" : "desativada") + " (Alt+Shift+M)"});
    fcarregaIcones(function (vic) {
        if (vgeracao != vpiscaGeracao) { return; }
        if (!vic) {
            chrome.action.setBadgeText({text: vativo ? "ON" : ""});
            chrome.action.setBadgeBackgroundColor({color: "#ff4500"});
            return;
        }
        chrome.action.setIcon({imageData: vativo ? vic.alerta : vic.normal});
        if (vativo) { vpiscaTimer = setInterval(fpiscaSelo, 700); }
    });
}

function falterna() {
    chrome.storage.local.get("ativo", function (vr) { chrome.storage.local.set({ativo: !vr.ativo}); });
}

function falternaPanico() {
    chrome.storage.session.get("panico", function (vr) {
        void chrome.runtime.lastError;
        chrome.storage.session.set({panico: !(vr && vr.panico)});
    });
}

var vcacheArq = null;

function fleArquivos(vfim) {
    if (vcacheArq) { vfim(vcacheArq); return; }
    chrome.storage.local.get(["ativo", "arquivos", "sites"], function (vr) { vcacheArq = vr || {}; vfim(vcacheArq); });
}

function fenderecoErp(vurl, vsites) {
    var vu = String(vurl || "");
    if (vu.indexOf("blob:") == 0) { vu = vu.substring(5); }
    try {
        var vx = new URL(vu);
        return /^\/(webpro|sistema)\//i.test(vx.pathname) || /(^|\.)agrosys\.com\.br$/i.test(vx.hostname) ||
               (vsites || []).indexOf(vx.origin) >= 0;
    } catch (e) { return false; }
}

function favisaAba(vtexto) {
    chrome.tabs.query({active: true}, function (vabas) {
        void chrome.runtime.lastError;
        (vabas || []).forEach(function (vtab) {
            if (vtab.id >= 0) { chrome.tabs.sendMessage(vtab.id, {gmAviso: vtexto}, {frameId: 0}, function () { void chrome.runtime.lastError; }); }
        });
    });
}

chrome.downloads.onCreated.addListener(function (vitem) {
    fleArquivos(function (vr) {
        var vbarra = vr.ativo && vr.arquivos !== false &&
                     (fenderecoErp(vitem.url, vr.sites) || fenderecoErp(vitem.finalUrl, vr.sites) || fenderecoErp(vitem.referrer, vr.sites));
        if (!vbarra) return;
        var vtira = function () { chrome.downloads.erase({id: vitem.id}, function () { void chrome.runtime.lastError; }); };
        chrome.downloads.cancel(vitem.id, function () {
            void chrome.runtime.lastError;
            chrome.downloads.search({id: vitem.id}, function (vachados) {
                void chrome.runtime.lastError;
                var vachado = vachados && vachados[0];
                if (vachado && vachado.state == "complete" && vachado.exists)
                { chrome.downloads.removeFile(vitem.id, function () { void chrome.runtime.lastError; vtira(); }); return; }
                vtira();
            });
        });
        favisaAba("Prote\u00e7\u00e3o ativa: download bloqueado (arquivo baixado n\u00e3o \u00e9 mascarado). Desative (Alt+Shift+M) para baixar.");
    });
});

function freaplicaAba(vtabId) {
    var venvia = function (vid) { chrome.tabs.sendMessage(vid, {gmReaplicar: true}, function () { void chrome.runtime.lastError; }); };
    if (typeof vtabId == "number" && vtabId >= 0) { venvia(vtabId); return; }
    chrome.tabs.query({active: true, lastFocusedWindow: true}, function (vabas) {
        void chrome.runtime.lastError;
        if (vabas && vabas.length > 0) { venvia(vabas[0].id); return; }
        chrome.tabs.query({active: true}, function (vtodas) {
            void chrome.runtime.lastError;
            (vtodas || []).forEach(function (t) { venvia(t.id); });
        });
    });
}

function fsincronizaMenus() {
    chrome.storage.local.get(["ativo", "conferir", "protege"], function (vr) {
        var vfim = function () { void chrome.runtime.lastError; };
        chrome.contextMenus.update("alternar", {title: (vr.ativo ? "Desativar prote\u00e7\u00e3o" : "Ativar prote\u00e7\u00e3o") + "  (Alt+Shift+M)"}, vfim);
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
        chrome.contextMenus.create({id: "reaplicar", parentId: "raiz", title: "Reaplicar a m\u00e1scara nesta tela  (Alt+Shift+R)", contexts: vtodos});
        chrome.contextMenus.create({id: "sep1", parentId: "raiz", type: "separator", contexts: vtodos});
        chrome.contextMenus.create({id: "conferir", parentId: "raiz", type: "checkbox", title: "Destacar dados mascarados", contexts: vtodos});
        chrome.contextMenus.create({id: "protege", parentId: "raiz", type: "checkbox", title: "Bloquear altera\u00e7\u00f5es no ERP", contexts: vtodos});
        chrome.contextMenus.create({id: "sep2", parentId: "raiz", type: "separator", contexts: vtodos});
        chrome.contextMenus.create({id: "alternar", parentId: "raiz", title: "Ativar/desativar prote\u00e7\u00e3o", contexts: vtodos});
        chrome.contextMenus.create({id: "panico", parentId: "raiz", title: "Ocultar/mostrar a tela  (Alt+Shift+O)", contexts: vtodos});
        fsincronizaMenus();
    });
}

chrome.runtime.onInstalled.addListener(function () {
    chrome.storage.local.get(null, function (vr) {
        var vnovo = {};
        for (var k in PADRAO) { if (vr[k] === undefined) { vnovo[k] = PADRAO[k]; } }
        chrome.storage.local.set(vnovo, function () { fcriaMenus(); fbloqueioRede(); fregistraScripts(); });
        fbadge(vr.ativo === undefined ? PADRAO.ativo : !!vr.ativo);
    });
});

chrome.storage.local.get("ativo", function (vr) { if (vr.ativo !== undefined) { fbadge(!!vr.ativo); } });

chrome.runtime.onStartup.addListener(function () {
    chrome.storage.local.get("ativo", function (vr) { fbadge(!!vr.ativo); });
    fcriaMenus();
    fbloqueioRede();
    fregistraScripts();
});

chrome.permissions.onAdded.addListener(function (vperm) {
    var vnovas = (vperm.origins || []).map(function (p) { return p.replace(/\/\*$/, ""); })
                                      .filter(function (o) { return /^https?:\/\/[^*\/]+$/.test(o); });
    if (vnovas.length == 0) { return; }
    chrome.storage.local.get("sites", function (vr) {
        var vsites = vr.sites || [];
        var vjuntas = vsites.concat(vnovas.filter(function (o) { return vsites.indexOf(o) < 0; }));
        chrome.storage.local.set({sites: vjuntas}, function () {
            fregistraScripts(function () { frecarregaAbas(vnovas); });
        });
    });
});

chrome.permissions.onRemoved.addListener(function () { fregistraScripts(); });

chrome.runtime.onMessage.addListener(function (vmsg, vremetente) {
    if (vmsg && typeof vmsg.gmRecarregar == "number" && vmsg.gmRecarregar >= 0 && !vremetente.tab) {
        fregistraScripts(function () { chrome.tabs.reload(vmsg.gmRecarregar); });
    }
});

chrome.commands.onCommand.addListener(function (vcmd) {
    if (vcmd == "alternar-mascara") { falterna(); }
    if (vcmd == "ocultar-tela") { falternaPanico(); }
    if (vcmd == "reaplicar-mascara") { freaplicaAba(); }
});

chrome.contextMenus.onClicked.addListener(function (vinfo, vtab) {
    var vid = vinfo.menuItemId;

    if (vid == "alternar") { falterna(); return; }
    if (vid == "panico") { falternaPanico(); return; }
    if (vid == "reaplicar") { freaplicaAba(vtab && vtab.id); return; }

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
    if (vmud.ativo || vmud.arquivos || vmud.sites) { vcacheArq = null; }
    if (vmud.ativo) { fbadge(!!vmud.ativo.newValue); }
    if (vmud.ativo || vmud.conferir || vmud.protege) { fsincronizaMenus(); }
    if (vmud.ativo || vmud.protege || vmud.sites) { fbloqueioRede(); }
    if (vmud.sites) { fregistraScripts(); }
});
