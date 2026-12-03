/* Generic Mask - painel do icone */
var CATS_PADRAO = {pessoa: true, empresa: true, local: true, documento: true, contato: true, placa: true, produto: true, logo: true,
                   bancario: true, credencial: true, nascimento: true, valor: false};
var vestado = {ativo: false, cat: CATS_PADRAO, regras: [], termos: "", sites: [], protege: true, conferir: false};
var vtimerTermos = null;
var vaba = {id: -1, origem: "", erp: false, frames: null};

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
            fleFrames(vfim);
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
    var vliberado = verp || vmanual;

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

    fid("siteManual").hidden = !(vmanual && !verp);
    fid("siteNome").textContent = vaba.origem.replace(/^https?:\/\//, "");

    fid("passo1").classList.toggle("feito", vestado.ativo);
}

function frender(vall) {
    vestado.ativo    = !!vall.ativo;
    vestado.cat      = Object.assign({}, CATS_PADRAO, vall.cat || {});
    vestado.regras   = vall.regras || [];
    vestado.termos   = vall.termos || "";
    vestado.sites    = vall.sites || [];
    vestado.protege  = (vall.protege !== false);
    vestado.conferir = !!vall.conferir;

    fid("alternar").classList.toggle("ligado", vestado.ativo);
    fid("conferir").checked = vestado.conferir;
    fid("protege").checked = vestado.protege;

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

function fcarrega() { chrome.storage.local.get(null, frender); }

function falterna() { chrome.storage.local.set({ativo: !vestado.ativo}); }

fid("alternar").addEventListener("click", falterna);
fid("ligar").addEventListener("click", falterna);

fid("liberar").addEventListener("click", function () {
    if (vaba.origem === "" || vestado.sites.indexOf(vaba.origem) >= 0) { return; }
    chrome.storage.local.set({sites: vestado.sites.concat([vaba.origem])});
});

fid("remover").addEventListener("click", function () {
    chrome.storage.local.set({sites: vestado.sites.filter(function (s) { return s !== vaba.origem; })});
});

fid("conferir").addEventListener("change", function (ev) { chrome.storage.local.set({conferir: ev.target.checked}); });
fid("protege").addEventListener("change", function (ev) { chrome.storage.local.set({protege: ev.target.checked}); });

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
    chrome.storage.local.get(null, function (vall) {
        var vchaves = Object.keys(vall).filter(function (k) { return k.indexOf("n:") == 0 || k.indexOf("f:") == 0; });
        if (vchaves.length > 0) { chrome.storage.local.remove(vchaves); }
    });
});

chrome.storage.onChanged.addListener(function (vmud, varea) {
    if (varea != "local") { return; }
    setTimeout(function () { fleFrames(fcarrega); }, 400);
});

fleAba(fcarrega);
setInterval(function () { fleFrames(frenderCartao); }, 1500);
