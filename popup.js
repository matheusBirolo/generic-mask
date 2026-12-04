/* Generic Mask - painel do icone */
var CATS_PADRAO = {pessoa: true, empresa: true, local: true, documento: true, contato: true, placa: true, produto: false, logo: true,
                   bancario: true, credencial: true, nascimento: true, valor: false};
var vestado = {ativo: false, cat: CATS_PADRAO, regras: [], termos: "", sites: [], protege: true, conferir: false, arquivos: true, panico: false,
               logoPers: false, logoTexto: "", logoEstilo: "agrosys"};
var vtimerTermos = null;
var vaba = {id: -1, origem: "", erp: false, frames: null, topo: null, permissao: false};

function fid(v) { return document.getElementById(v); }

/* Aba ativa: endereco e, se a extensao alcancar, a situacao de cada frame (dados trocados, bloqueios) */
function fleAba(vfim) {
    try {
        chrome.tabs.query({active: true, currentWindow: true}, function (vabas) {
            var vtab = (vabas && vabas[0]) || {};
            vaba.id = (vtab.id === undefined ? -1 : vtab.id);
            vaba.origem = "";
            vaba.erp = false;
            try {
                var vu = new URL(vtab.url || "");
                if (vu.protocol == "http:" || vu.protocol == "https:") {
                    vaba.origem = vu.origin;
                    vaba.erp = /^\/(webpro|sistema)\//i.test(vu.pathname);
                }
            } catch (e) {}
            if (vaba.origem === "") { fleFrames(vfim); return; }
            chrome.permissions.contains({origins: [vaba.origem + "/*"]}, function (vtem) {
                void chrome.runtime.lastError;
                vaba.permissao = !!vtem;
                fleFrames(vfim);
            });
        });
    } catch (e) { vfim(); }
}

function fleFrames(vfim) {
    if (vaba.id < 0 || vaba.origem === "" || !chrome.scripting) { vfim(); return; }
    try {
        chrome.scripting.executeScript({
            target: {tabId: vaba.id, allFrames: true},
            func: function () { return (window.__mascaraERPInfo ? window.__mascaraERPInfo() : null); }
        }, function (vres) {
            void chrome.runtime.lastError;
            vaba.frames = (vres || []).map(function (r) { return r && r.result; }).filter(Boolean);
            vaba.topo = null;
            (vres || []).forEach(function (r) { if (r && r.frameId === 0 && r.result) { vaba.topo = r.result; } });
            vfim();
        });
    } catch (e) { vfim(); }
}

function frenderCartao() {
    var vframes = vaba.frames || [];
    var vtrocas = 0, vbloq = 0, verpFrame = false;
    vframes.forEach(function (f) {
        vtrocas += f.trocas || 0;
        vbloq += f.bloqueios || 0;
        if (f.erp) { verpFrame = true; }
    });

    var verp = vaba.erp || verpFrame;
    var vmanual = vaba.origem !== "" && vestado.sites.indexOf(vaba.origem) >= 0;
    var vliberado = !!(vaba.topo && vaba.topo.permitido);

    var vcartao = "cNavegador";
    if (vaba.origem !== "") {
        if (!vliberado) { vcartao = "cFora"; }
        else { vcartao = (vestado.ativo ? "cLigada" : "cDesligada"); }
    }

    ["cDesligada", "cLigada", "cFora", "cNavegador"].forEach(function (v) { fid(v).hidden = (v != vcartao); });
    fid("cartao").className = "cartao" + (vcartao == "cLigada" ? " ok" : (vcartao == "cFora" ? " alerta" : ""));

    fid("nTrocas").textContent = vtrocas;
    fid("nBloq").textContent = vbloq;
    fid("caixaBloq").hidden = !vestado.protege;

    fid("siteManual").hidden = !(vmanual && vliberado && !verp);
    document.querySelectorAll(".btnPanico").forEach(function (vb) { vb.textContent = (vestado.panico ? "Mostrar tela" : "Ocultar tela"); });
    fid("siteNome").textContent = vaba.origem.replace(/^https?:\/\//, "");
}

function frender(vall) {
    vestado.ativo    = !!vall.ativo;
    vestado.cat      = Object.assign({}, CATS_PADRAO, vall.cat || {});
    vestado.regras   = vall.regras || [];
    vestado.termos   = vall.termos || "";
    vestado.sites    = vall.sites || [];
    vestado.protege  = (vall.protege !== false);
    vestado.conferir = !!vall.conferir;
    vestado.arquivos = (vall.arquivos !== false);
    vestado.panico   = !!vall.panico;
    vestado.logoPers   = !!vall.logoPers;
    vestado.logoTexto  = String(vall.logoTexto || "");
    vestado.logoEstilo = vall.logoEstilo || "agrosys";

    fid("alternar").classList.toggle("ligado", vestado.ativo);
    fid("conferir").checked = vestado.conferir;
    fid("protege").checked = vestado.protege;
    fid("arquivos").checked = vestado.arquivos;
    fid("logoPers").checked = vestado.logoPers;
    fid("logoCaixa").hidden = !vestado.logoPers;
    fid("logoEstilo").value = vestado.logoEstilo;
    if (document.activeElement !== fid("logoTexto")) { fid("logoTexto").value = vestado.logoTexto; }

    document.querySelectorAll("[data-cat]").forEach(function (vchk) {
        vchk.checked = (vestado.cat[vchk.getAttribute("data-cat")] !== false);
    });

    var vtermos = fid("termos");
    if (document.activeElement !== vtermos) { vtermos.value = vestado.termos; }

    var vlista = fid("regras");
    vlista.innerHTML = "";
    if (vestado.regras.length == 0) {
        var vvazio = document.createElement("li");
        vvazio.className = "vazio";
        vvazio.textContent = "Nenhuma";
        vlista.appendChild(vvazio);
    }
    vestado.regras.forEach(function (vr, vidx) {
        var vli = document.createElement("li");
        var vtxt = document.createElement("span");
        vtxt.textContent = vr.rotulo + (vr.excluir ? " (mostrar real)" : " (mascarar)");
        if (vr.excluir) { vtxt.className = "exc"; }
        var vx = document.createElement("button");
        vx.type = "button";
        vx.title = "Remover";
        vx.textContent = "x";
        vx.addEventListener("click", function () {
            var vnova = vestado.regras.slice();
            vnova.splice(vidx, 1);
            chrome.storage.local.set({regras: vnova});
        });
        vli.appendChild(vtxt);
        vli.appendChild(vx);
        vlista.appendChild(vli);
    });
    fid("qtdRegras").textContent = vestado.regras.length;
    fid("desfazer").disabled = (vestado.regras.length == 0);
    fid("limparRegras").disabled = (vestado.regras.length == 0);

    var vqtd = 0;
    for (var k in vall) { if (k.indexOf("n:") == 0) { vqtd++; } }
    fid("qtdNomes").textContent = vqtd;

    frenderCartao();
}

function fcarrega() {
    chrome.storage.local.get(null, function (vall) {
        chrome.storage.session.get(null, function (vsessao) {
            void chrome.runtime.lastError;
            frender(Object.assign({}, vall || {}, vsessao || {}));
        });
    });
}

function falterna() { chrome.storage.local.set({ativo: !vestado.ativo}); }

fid("alternar").addEventListener("click", falterna);
fid("ligar").addEventListener("click", falterna);

fid("liberar").addEventListener("click", function () {
    if (vaba.origem === "") { return; }
    if (!vaba.permissao) {
        chrome.permissions.request({origins: [vaba.origem + "/*"]}, function () { void chrome.runtime.lastError; });
        return;
    }
    var vtab = vaba.id;
    var vrecarrega = function () { chrome.runtime.sendMessage({gmRecarregar: vtab}, function () { void chrome.runtime.lastError; }); };
    if (vestado.sites.indexOf(vaba.origem) >= 0) { vrecarrega(); return; }
    chrome.storage.local.set({sites: vestado.sites.concat([vaba.origem])}, vrecarrega);
});

fid("remover").addEventListener("click", function () {
    chrome.storage.local.set({sites: vestado.sites.filter(function (s) { return s !== vaba.origem; })});
    chrome.permissions.remove({origins: [vaba.origem + "/*"]}, function () { void chrome.runtime.lastError; });
});

fid("conferir").addEventListener("change", function (ev) { chrome.storage.local.set({conferir: ev.target.checked}); });
fid("protege").addEventListener("change", function (ev) { chrome.storage.local.set({protege: ev.target.checked}); });
fid("arquivos").addEventListener("change", function (ev) { chrome.storage.local.set({arquivos: ev.target.checked}); });

fid("logoPers").addEventListener("change", function (ev) {
    var vmuda = {logoPers: ev.target.checked};
    if (ev.target.checked && vestado.cat.logo === false) { vmuda.cat = Object.assign({}, vestado.cat, {logo: true}); }
    chrome.storage.local.set(vmuda);
});
fid("logoEstilo").addEventListener("change", function (ev) { chrome.storage.local.set({logoEstilo: ev.target.value}); });
var vlogoTimer = 0;
function fgravaLogoTexto() {
    clearTimeout(vlogoTimer);
    chrome.storage.local.set({logoTexto: fid("logoTexto").value});
}
fid("logoTexto").addEventListener("input", function () {
    clearTimeout(vlogoTimer);
    vlogoTimer = setTimeout(fgravaLogoTexto, 300);
});
fid("logoTexto").addEventListener("change", fgravaLogoTexto);

fid("reaplicar").addEventListener("click", function () {
    if (vaba.id < 0) { return; }
    chrome.tabs.sendMessage(vaba.id, {gmReaplicar: true}, function () { void chrome.runtime.lastError; });
});

document.querySelectorAll(".btnPanico").forEach(function (vb) {
    vb.addEventListener("click", function () { chrome.storage.session.set({panico: !vestado.panico}); });
});

document.querySelectorAll("[data-cat]").forEach(function (vchk) {
    vchk.addEventListener("change", function () {
        var vcat = Object.assign({}, vestado.cat);
        vcat[vchk.getAttribute("data-cat")] = vchk.checked;
        chrome.storage.local.set({cat: vcat});
    });
});

fid("termos").addEventListener("input", function (ev) {
    clearTimeout(vtimerTermos);
    vtimerTermos = setTimeout(function () { chrome.storage.local.set({termos: ev.target.value}); }, 500);
});

fid("desfazer").addEventListener("click", function () {
    if (vestado.regras.length > 0) { chrome.storage.local.set({regras: vestado.regras.slice(0, -1)}); }
});

fid("limparRegras").addEventListener("click", function () { chrome.storage.local.set({regras: []}); });

fid("esquecer").addEventListener("click", function () {
    chrome.storage.session.get(null, function (vsessao) {
        var vnomes = Object.keys(vsessao || {}).filter(function (k) { return k.indexOf("n:") == 0; });
        if (vnomes.length > 0) { chrome.storage.session.remove(vnomes); }
    });
    chrome.storage.local.get(null, function (vall) {
        var vchaves = Object.keys(vall).filter(function (k) { return k.indexOf("n:") == 0 || k.indexOf("f:") == 0; });
        if (vchaves.length > 0) { chrome.storage.local.remove(vchaves); }
        var vregras = (vall.regras || []).filter(function (vr) { return vr.tipo != "texto"; });
        chrome.storage.local.set({termos: "", regras: vregras});
    });
    fid("termos").value = "";
});

chrome.storage.onChanged.addListener(function (vmud, varea) {
    if (varea != "local" && varea != "session") { return; }
    setTimeout(function () { fleFrames(fcarrega); }, 400);
});

fleAba(fcarrega);
setInterval(function () { fleFrames(frenderCartao); }, 1500);
fid("versao").textContent = "v" + chrome.runtime.getManifest().version;
