/* =============================================================================
   Generic Mask - troca dados de cliente por ficticios na tela, para gravar video
   Roda em toda pagina, iframe e pop-up desde o inicio (inclusive apos F5), mas
   so age em site do ERP: caminho /webpro/ ou /sistema/ (o site e liberado
   sozinho) ou site liberado no painel.
   Acha o dado por: titulo da coluna, rotulo ao lado ("Cliente:"), id/name do
   campo, formato (CPF, CNPJ, CEP, e-mail, telefone, placa), regras da Visao
   PCP, lista de autocompletar e Alt+clique do usuario.
   O ficticio sai de um hash do nome real: mesmo nome = mesmo ficticio sempre.
   Nao altera o valor de campo de formulario (mostra uma etiqueta por cima).
   Ligada, trava botao de gravacao (protege.js barra a requisicao).
   ============================================================================= */
(function () {
    "use strict";

    if (window.__mascaraERP) { return; }
    window.__mascaraERP = true;

    var CATS_PADRAO = {pessoa: true, empresa: true, local: true, documento: true, contato: true, placa: true, produto: false, logo: true,
                       bancario: true, credencial: true, nascimento: true, valor: false};
    var GRUPO_CAT = {pessoa: "pessoa", vazio: "pessoa", empresa: "empresa", local: "local", endereco: "local",
                     documento: "documento", contato: "contato", placa: "placa", propriedade: "local", gps: "local",
                     bancario: "bancario", credencial: "credencial", nascimento: "nascimento", valor: "valor",
                     produtoDesc: "produto", produto: "produto", arvore: "produto", grupo: "produto", parada: "produto"};

    var S = {ativo: false, cat: Object.assign({}, CATS_PADRAO), termos: [], regras: [], nomes: {},
             sites: [], protege: true, conferir: false, arquivos: true};

    var vligado    = false;
    var vobs       = null;
    var vtrocas    = [];
    var vporNo     = new WeakMap();
    var vcabCache  = new WeakMap();
    var vfakes     = {};
    var vregex     = null;
    var vregexSujo = true;
    var vinputs    = [];
    var vporInput  = new WeakMap();
    var vcamada    = null;
    var vraf       = 0;
    var vglobalTimer = null;
    var vpreview   = null;
    var vestiloConferir = null;
    var vporImg    = new WeakMap();

    /* ---------------------------------------------------------------------
       Site: so age no ERP
       --------------------------------------------------------------------- */
    function forigem() {
        try { if (location.origin && location.origin !== "null") { return location.origin; } } catch (e) {}
        try { if (location.ancestorOrigins && location.ancestorOrigins.length) { return location.ancestorOrigins[0]; } } catch (e) {}
        return "";
    }

    var vorigem    = forigem();
    var vpareceErp = /^\/(webpro|sistema)\//i.test(location.pathname || "");

    function fsitePermitido() { return vpareceErp || (vorigem !== "" && S.sites.indexOf(vorigem) >= 0); }

    /* O estado (chrome.storage) chega assincrono: ate la a pagina do ERP fica oculta,
       senao o que ja vem no HTML (logo, texto) e desenhado real. Marca no localStorage
       do site diz, sem esperar, se a mascara estava ligada nele */
    var vocultaInicio = null;

    function fmarcaLocal(v) {
        try {
            if (v === undefined) { return localStorage.getItem("__mascaraERP"); }
            if (localStorage.getItem("__mascaraERP") !== v) { localStorage.setItem("__mascaraERP", v); }
        } catch (e) {}
        return null;
    }

    var vavisoInicio = null;

    function fliberaInicio() {
        if (vocultaInicio) { vocultaInicio.remove(); vocultaInicio = null; }
        if (vavisoInicio) { vavisoInicio.remove(); vavisoInicio = null; }
    }

    function fbotaoAviso(vtexto, vacao) {
        var vb = document.createElement("button");
        vb.type = "button";
        vb.textContent = vtexto;
        vb.style.cssText = "height:24px;padding:0 16px;background:#deedf8;border:1px solid #79b7e7;border-radius:3px;color:#2e6e9e;font:600 12px 'Segoe UI',Roboto,Arial,sans-serif;cursor:pointer;transition:background-color .15s;";
        vb.addEventListener("mouseenter", function () { vb.style.background = "#ffffff"; vb.style.borderColor = "#f39471"; vb.style.color = "#ff4500"; });
        vb.addEventListener("mouseleave", function () { vb.style.background = "#deedf8"; vb.style.borderColor = "#79b7e7"; vb.style.color = "#2e6e9e"; });
        vb.addEventListener("click", vacao);
        return vb;
    }

    function fveuAviso(vfundo, vtitulo, vtexto, vbotoes) {
        var vveu = document.createElement("div");
        vveu.setAttribute("data-mascara-ui", "1");
        vveu.style.cssText = "position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;visibility:visible;" +
                             "display:flex;align-items:center;justify-content:center;" + vfundo;

        var vcaixa = document.createElement("div");
        vcaixa.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:10px;max-width:440px;padding:24px 34px;" +
                               "background:#ffffff;border:1px solid #82b5dc;border-radius:4px;box-shadow:0 12px 32px rgba(43,65,132,.15);" +
                               "font:600 14px 'Segoe UI',Roboto,Arial,sans-serif;color:#2b4184;text-align:center;";

        var vt = document.createElement("div");
        vt.textContent = vtitulo;
        vcaixa.appendChild(vt);

        if (vtexto) {
            var vd = document.createElement("div");
            vd.style.cssText = "font-weight:400;font-size:12px;color:#4b5563;";
            vd.textContent = vtexto;
            vcaixa.appendChild(vd);
        }

        if (vbotoes && vbotoes.length) {
            var vlinha = document.createElement("div");
            vlinha.style.cssText = "display:flex;gap:8px;margin-top:4px;";
            vbotoes.forEach(function (vb) { vlinha.appendChild(fbotaoAviso(vb[0], vb[1])); });
            vcaixa.appendChild(vlinha);
        }

        vveu.appendChild(vcaixa);
        return vveu;
    }

    function favisoInicio() {
        if (!vocultaInicio || vavisoInicio || !document.documentElement) { return; }
        vavisoInicio = fveuAviso("background:#f5faff;", "Generic Mask: prote\u00e7\u00e3o n\u00e3o carregou",
                                 "A tela foi ocultada para n\u00e3o expor dados de clientes.",
                                 [["Recarregar", function () { location.reload(); }], ["Mostrar sem prote\u00e7\u00e3o", fliberaInicio]]);
        document.documentElement.appendChild(vavisoInicio);
    }

    var vpanico = null;

    function fpanico(vocultar) {
        if (window !== window.top) { return; }
        if (!vocultar || !fsitePermitido()) {
            if (vpanico) { vpanico.remove(); vpanico = null; }
            return;
        }
        if (vpanico || !document.documentElement) { return; }
        vpanico = fveuAviso("background:rgba(245,250,255,.82);backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px);",
                            "Tela pausada", "Alt+Shift+O para voltar",
                            [["Mostrar tela", function () { try { chrome.storage.session.set({panico: false}); } catch (e) { fpanico(false); } }]]);
        document.documentElement.appendChild(vpanico);
    }

    var vehPdf = (document.contentType === "application/pdf");
    var vpdfOculto = false;

    function fpdf() {
        if (!vehPdf) { return; }
        var vocultar = vligado && S.arquivos;
        if (vocultar && !vpdfOculto && document.documentElement) {
            vpdfOculto = true;
            var vestilo = document.createElement("style");
            vestilo.setAttribute("data-mascara-ui", "1");
            vestilo.textContent = "embed,object{display:none !important}";
            document.documentElement.appendChild(vestilo);
            document.documentElement.appendChild(fveuAviso("background:#f5faff;", "Relat\u00f3rio em PDF oculto",
                "PDF n\u00e3o \u00e9 mascarado. Desative a prote\u00e7\u00e3o (Alt+Shift+M) para ver o relat\u00f3rio.", null));
        } else if (!vocultar && vpdfOculto) {
            location.reload();
        }
    }

    (function () {
        if (!(vpareceErp || fmarcaLocal() == "1") || !document.documentElement) { return; }
        vocultaInicio = document.createElement("style");
        vocultaInicio.setAttribute("data-mascara-ui", "1");
        vocultaInicio.textContent = "html{visibility:hidden !important}";
        document.documentElement.appendChild(vocultaInicio);
        setTimeout(favisoInicio, 3000);
    })();

    /* ---------------------------------------------------------------------
       Texto: normalizacao e hash
       --------------------------------------------------------------------- */
    var vacentos = new RegExp("[" + String.fromCharCode(768) + "-" + String.fromCharCode(879) + "]", "g");
    var vletra   = "A-Za-z0-9" + String.fromCharCode(192) + "-" + String.fromCharCode(255);

    function fsemAcento(s) { return String(s).normalize("NFD").replace(vacentos, ""); }
    function fnorm(s) { return String(s).toUpperCase().replace(/\s+/g, " ").trim(); }
    function fchave(s) { return fsemAcento(fnorm(s)); }

    function fhash(s) {
        var h = 2166136261;
        for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        return h >>> 0;
    }

    /* ---------------------------------------------------------------------
       Ficticio visivelmente falso: "<Rotulo> N" (Cliente 1, Comprimento 2),
       placa AAA0001, CPF 000.000.000-01, (00) 00000-0001, email1@exemplo.com.
       N e por rotulo e fica guardado (f:<ROTULO>|<hash do real>): o mesmo dado
       real recebe o mesmo numero em qualquer tela e depois do F5.
       --------------------------------------------------------------------- */
    var ROTULO_PADRAO = {pessoa: "Pessoa", empresa: "Empresa", local: "Cidade", endereco: "Endere\u00e7o",
                         produto: "Produto", grupo: "Grupo", arvore: "\u00c1rvore", parada: "Parada", manual: "Dado",
                         propriedade: "Propriedade", bancario: "Conta"};

    var vnumeros   = {};
    var vmaximo    = {};
    var vpendentes = null;

    function fguardaNumero(vk, n) {
        vnumeros[vk] = n;
        var vrot = vk.substring(2, vk.lastIndexOf("|"));
        if (!(vmaximo[vrot] >= n)) { vmaximo[vrot] = n; }
    }

    function fnumeroMudou(vk, n) {
        if (n === undefined) {
            delete vnumeros[vk];
            vmaximo = {};
            for (var k in vnumeros) { fguardaNumero(k, vnumeros[k]); }
            return;
        }
        if (!vnumeros[vk]) { fguardaNumero(vk, n); }
    }

    function fnumero(vrotulo, vreal) {
        var vrot = fchave(vrotulo);
        var vk = "f:" + vrot + "|" + fhash(vreal).toString(36);
        var n = vnumeros[vk];
        if (n) { return n; }

        n = (vmaximo[vrot] || 0) + 1;
        fguardaNumero(vk, n);

        if (!vpendentes) {
            vpendentes = {};
            setTimeout(function () {
                var vgrava = vpendentes;
                vpendentes = null;
                try { chrome.storage.local.set(vgrava); } catch (e) {}
            }, 300);
        }
        vpendentes[vk] = n;
        return n;
    }

    function fregistraFake(vfake) { vfakes[fnorm(vfake)] = true; return vfake; }

    var vforaRotulo = new RegExp("[^" + vletra + " ./()-]", "g");

    /* Texto do titulo/rotulo apresentavel: "MUNICIPIO:" -> "Municipio" */
    function flimpaRotulo(vtexto) {
        if (!vtexto) { return null; }
        var vt = String(vtexto).replace(vforaRotulo, " ").replace(/\s+/g, " ").replace(/[\s.:\/-]+$/, "").trim();
        if (!vt || !/[A-Za-z]/.test(fsemAcento(vt))) { return null; }
        if (vt === vt.toUpperCase()) {
            vt = vt.toLowerCase().replace(/(^|[\s\/(-])(\S)/g, function (m, a, b) { return a + b.toUpperCase(); })
                   .replace(/ (De|Da|Do|Das|Dos|E) /g, function (m) { return m.toLowerCase(); });
        }
        if (vt.length > 22) { vt = vt.substring(0, 22).trim(); }
        return vt;
    }

    function fnumerado(vcat, vtexto, vrotulo) {
        var vnome = vrotulo || ROTULO_PADRAO[vcat] || "Dado";
        var vk = fchave(vtexto);
        if (vcat == "pessoa" || vcat == "empresa" || vcat == "local" || vcat == "manual") { vk = vk.substring(0, 17).trim(); }
        return fregistraFake(vnome + " " + fnumero(vnome, vk));
    }

    /* Mantem o formato e troca os digitos por zeros com o numero no fim */
    function fzerado(vrotulo, s) {
        if (vfakes[fnorm(s)] || /^[^1-9]*$/.test(s)) { return s; }
        var vqtd = (s.match(/\d/g) || []).length;
        if (vqtd == 0) { return s; }
        var n = String(fnumero(vrotulo + vqtd, s.replace(/\D/g, "")));
        var vnovo = (new Array(vqtd + 1).join("0") + n).slice(-vqtd);
        var i = 0;
        return fregistraFake(s.replace(/\d/g, function () { return vnovo.charAt(i++); }));
    }

    function fdocumento(s) { return fzerado("DOCUMENTO", s); }
    function ftelefone(s) { return fzerado("TELEFONE", s); }

    function femail(s) {
        if (vfakes[fnorm(s)]) { return s; }
        return fregistraFake("email" + fnumero("EMAIL", s.toLowerCase()) + "@exemplo.com");
    }

    function fplaca(s) {
        if (vfakes[fnorm(s)] || vfakes[fnorm(s.replace("-", ""))]) { return s; }
        var n = String(fnumero("PLACA", fchave(s).replace("-", "")));
        var vnum = ("0000" + n).slice(-Math.max(4, n.length));
        vfakes["AAA" + vnum] = true;
        return fregistraFake(s.indexOf("-") >= 0 ? "AAA-" + vnum : "AAA" + vnum);
    }

    var PONTO = "\u2022";

    /* Mantem o formato e esconde os digitos com pontos: R$ 1.250,00 -> R$ o.ooo,oo */
    function fvalor(s) { return (/\d/.test(s) ? fregistraFake(s.replace(/\d/g, PONTO)) : s); }

    function fsenha() { return fregistraFake(new Array(9).join(PONTO)); }

    function fnascimento(s) {
        if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) { return fregistraFake("01/01/1900"); }
        if (/^\d{2}\/\d{2}\/\d{2}$/.test(s)) { return fregistraFake("01/01/00"); }
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) { return fregistraFake("01/01/1900"); }
        return fzerado("NASC", s);
    }

    function fgps(s) { return fzerado("GPS", s); }

    /* IPv4; 1.250.000.000 (milhar brasileiro) nao e IP */
    function fip(s) {
        var vp = s.split(".");
        if (vp.some(function (o) { return +o > 255; })) { return s; }
        if (vp.slice(1).every(function (o) { return o.length == 3; })) { return s; }
        if (vfakes[fnorm(s)]) { return s; }
        return fregistraFake("0.0.0." + fnumero("IP", s));
    }

    function fluhn(s) {
        var vd = s.replace(/\D/g, ""), vsoma = 0, valt = false;
        for (var i = vd.length - 1; i >= 0; i--) {
            var n = +vd.charAt(i);
            if (valt) { n *= 2; if (n > 9) { n -= 9; } }
            vsoma += n;
            valt = !valt;
        }
        return vsoma % 10 == 0;
    }

    function fcartao(s) { return (fluhn(s) ? fzerado("CARTAO", s) : s); }

    function fcodigo(s) { return /^[\s\d.,\/:()%+\-]*$/.test(s); }

    /* Linha de total/media e opcao vazia de lista nao sao dado de ninguem */
    var RE_TOTAL   = /^((?:sub[\s-]?)?tota(?:l|is)(?:\s+geral)?|m[e\u00e9]dia(?:\s+geral)?|soma)(?![A-Za-z\u00c0-\u00ff])([\s:.\-]*)([\s\S]*)$/i;
    var RE_SOLTA   = /^[^A-Za-z\u00c0-\u00ff]*(?:outros|outras|diversos|geral|nenhum|nenhuma)[^A-Za-z\u00c0-\u00ff]*$/i;
    var RE_OPCAO   = /^\s*(?:<-|-{2,}|=+|\*+)|^[^A-Za-z\u00c0-\u00ff]*(?:selecione|escolha|todos|todas)(?![A-Za-z\u00c0-\u00ff])/i;

    function festrutura(s) {
        if (RE_SOLTA.test(s) || RE_OPCAO.test(s)) { return true; }
        var m = RE_TOTAL.exec(s);
        return !!(m && (!/[A-Za-z0-9\u00c0-\u00ff]/.test(m[3]) || /^\(/.test(m[3])));
    }

    /* Troca o texto inteiro de um campo ja classificado */
    function ftextoFake(vtexto, vcat, vnaoAprende, vrotulo) {
        var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(vtexto);
        var vini = m[1], vcore = m[2], vfim = m[3];

        if (vcore === "") { return vtexto; }
        if (vcat == "vazio") { return vini + vfim; }
        if (vfakes[fnorm(vcore)]) { return vtexto; }

        if (vcat == "global") { return fglobalTexto(vtexto); }

        if (festrutura(vcore)) { return vtexto; }
        var vtot = RE_TOTAL.exec(vcore);
        if (vtot) { return vini + vtot[1] + vtot[2] + ftextoFake(vtot[3], vcat, vnaoAprende, vrotulo) + vfim; }

        if (vcat == "manual") { return vini + fnumerado("manual", vcore, vrotulo) + vfim; }
        if (vcat == "credencial") { return vini + fsenha() + vfim; }
        if (vcat == "valor") { return vini + fvalor(vcore) + vfim; }
        if (vcat == "nascimento") { return vini + fnascimento(vcore) + vfim; }
        if (vcat == "gps") { return vini + fgps(vcore) + vfim; }
        if (vcat == "documento") { return vini + fdocumento(vcore) + vfim; }
        if (vcat == "contato") {
            if (vcore.indexOf("@") > 0) { return vini + femail(vcore) + vfim; }
            if (/^\d{1,3}(\.\d{1,3}){3}$/.test(vcore)) { return vini + fip(vcore) + vfim; }
            return vini + ftelefone(vcore) + vfim;
        }
        if (vcat == "bancario") {
            if (vcore.indexOf("@") > 0) { return vini + femail(vcore) + vfim; }
            if ((vcore.match(/\d/g) || []).length >= 3) { return vini + fzerado("BANCO", vcore) + vfim; }
        }
        if (vcat == "placa") { return (fcodigo(vcore) ? vtexto : vini + fplaca(vcore) + vfim); }

        if (fcodigo(vcore)) { return vtexto; }

        /* Unidade de medida, sigla de UF etc. (KG, UN, SC) nao identificam ninguem */
        if (/^[A-Za-z\u00c0-\u00ff]{1,3}\.?$/.test(vcore)) { return vtexto; }

        var vpref = "";
        var vcod  = /^(\d+\s*-\s*)([\s\S]+)$/.exec(vcore);

        if (vcat == "produtoDesc") {
            if (!vcod) {
                if (/^total$/i.test(vcore)) { return vtexto; }
                return vini + fnumerado("grupo", vcore) + vfim;
            }
            vcat = "produto";
            vrotulo = null;
        }

        if (vcod) { vpref = vcod[1]; vcore = vcod[2]; }
        if (vfakes[fnorm(vcore)]) { return vtexto; }

        if (!vnaoAprende) { fregistraNome(vcat, vcore, vrotulo); }
        return vini + vpref + fnumerado(vcat, vcore, vrotulo) + vfim;
    }

    /* Nome aprendido num campo vira troca global (texto solto, titulo, grafico) */
    function fregistraNome(vcat, vcore, vrotulo) {
        var vk = fnorm(vcore);
        if (vk.length < 5 || !/[A-Z]/.test(fsemAcento(vk)) || S.nomes[vk] || festrutura(vk) || RE_TOTAL.test(vk)) { return; }
        if (fexcluiTexto(vk)) { return; }

        S.nomes[vk] = vcat + "|" + (vrotulo || "");
        vregexSujo = true;

        var vgrava = {};
        vgrava["n:" + vk] = S.nomes[vk];
        try { chrome.storage.session.set(vgrava, function () { void chrome.runtime.lastError; }); } catch (e) {}
    }

    function fesqueceNome(vk) {
        try { chrome.storage.session.remove("n:" + vk, function () { void chrome.runtime.lastError; }); } catch (e) {}
    }

    function fexcluiTexto(vk) {
        for (var i = 0; i < S.regras.length; i++) {
            if (S.regras[i].tipo == "texto" && S.regras[i].excluir && S.regras[i].valor == vk) { return true; }
        }
        return false;
    }

    /* ---------------------------------------------------------------------
       Troca global: TERMOS, nomes aprendidos, regras de texto e formatos
       --------------------------------------------------------------------- */
    var RE_CNPJ  = /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g;
    var RE_CPF   = /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g;
    var RE_CEP   = /\b\d{5}-\d{3}\b/g;
    var RE_FONE  = /(?:\+55\s?)?(?:\(\d{2}\)|\b[1-9]\d)\s?(?:9\d{4}|[2-5]\d{3})-?\d{4}\b/g;
    var RE_NFE   = /\b\d{4}(?:\s?\d{4}){10}\b/g;
    var RE_BOLETO = /\b\d{5}\.?\d{5}\s?\d{5}\.?\d{6}\s?\d{5}\.?\d{6}\s?\d\s?\d{14}\b/g;
    var RE_PIS   = /\b\d{3}\.\d{5}\.\d{2}-\d\b/g;
    var RE_RG    = /\b\d{1,2}\.\d{3}\.\d{3}-[\dXx]\b/g;
    var RE_CARTAO = /(?<!\d[ -]?)\b(?:\d{4}[ -]){3}\d{4}\b(?![ -]?\d)/g;
    var RE_IP    = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g;
    var RE_GPS   = /-?\b\d{1,2}[.,]\d{4,}\s*[,;]\s*-?\d{1,3}[.,]\d{4,}\b/g;
    var RE_DMS   = /\b\d{1,3}\s?\u00b0\s?\d{1,2}\s?['\u2019]\s?\d{1,2}(?:[.,]\d+)?\s?["\u201d]\s?[NSLOWE]\b/g;
    var RE_REAIS = /R\$\s?-?\d{1,3}(?:\.\d{3})*(?:,\d{2})?/g;
    var RE_EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
    var RE_PLACA = /\b[A-Z]{3}-?\d[A-Z0-9]\d{2}\b/g;

    function fescRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

    var vmapaAtual = {};

    function fmontaRegex() {
        if (!vregexSujo) { return vregex; }
        vregexSujo = false;

        vmapaAtual = {};
        S.termos.forEach(function (vt) { vmapaAtual[fnorm(vt[0])] = {fake: vt[1]}; });
        S.regras.forEach(function (vr) {
            if (vr.tipo == "texto" && !vr.excluir && !vmapaAtual[vr.valor]) { vmapaAtual[vr.valor] = {cat: vr.cat || "pessoa"}; }
        });
        for (var vk in S.nomes) {
            var vpartes = String(S.nomes[vk]).split("|");
            if (festrutura(vk) || RE_TOTAL.test(vk)) { continue; }
            if (!vmapaAtual[vk] && S.cat[GRUPO_CAT[vpartes[0]]] !== false) { vmapaAtual[vk] = {cat: vpartes[0], rotulo: vpartes[1] || null}; }
        }

        var vchaves = Object.keys(vmapaAtual).filter(function (k) { return k.length >= 3; });
        vchaves.sort(function (a, b) { return b.length - a.length; });

        vregex = (vchaves.length > 0
                  ? new RegExp("(?<![" + vletra + "])(?:" + vchaves.map(fescRegex).join("|").replace(/ /g, "\\s+") + ")(?![" + vletra + "])", "gi")
                  : null);
        return vregex;
    }

    function fglobalTexto(s) {
        var vre = fmontaRegex();
        var r = s;

        if (vre) {
            r = r.replace(vre, function (vachado) {
                var vitem = vmapaAtual[fnorm(vachado)];
                if (!vitem) { return vachado; }
                if (vitem.fake !== undefined) { return vitem.fake; }
                return fnumerado(vitem.cat, vachado, vitem.rotulo);
            });
        }

        if (S.cat.documento) {
            r = r.replace(RE_NFE, fdocumento).replace(RE_BOLETO, fdocumento).replace(RE_CNPJ, fdocumento)
                 .replace(RE_CPF, fdocumento).replace(RE_PIS, fdocumento).replace(RE_RG, fdocumento).replace(RE_CEP, fdocumento);
        }
        if (S.cat.bancario) { r = r.replace(RE_CARTAO, fcartao); }
        if (S.cat.contato) { r = r.replace(RE_EMAIL, femail).replace(RE_FONE, ftelefone).replace(RE_IP, fip); }
        if (S.cat.local) { r = r.replace(RE_GPS, fgps).replace(RE_DMS, fgps); }
        if (S.cat.valor) { r = r.replace(RE_REAIS, fvalor); }
        if (S.cat.placa) { r = r.replace(RE_PLACA, fplaca); }
        return r;
    }

    /* ---------------------------------------------------------------------
       Classificacao: que tipo de dado este elemento mostra
       --------------------------------------------------------------------- */
    /* Titulo/rotulo -> categoria. Ordem importa: a primeira que casa vence.
       FRASES e FORTES valem mesmo com palavra de NAO_CAB ("Data Nasc", "Nr. CPF");
       PALAVRAS nao. Palavra com 6+ letras casa tambem como prefixo. */
    var FRASES = [
        ["credencial", ["CHAVE API", "API KEY", "CLIENT SECRET"]],
        ["bancario",   ["CONTA CORRENTE", "CONTA BANCARIA", "CONTA POUPANCA", "DADOS BANCARIOS", "CHAVE PIX"]],
        ["nascimento", ["DATA DE NASCIMENTO", "DATA NASC", "DT NASC"]],
        ["documento",  ["CHAVE DE ACESSO", "CHAVE NFE", "CHAVE NF-E", "LINHA DIGITAVEL", "INSCRICAO ESTADUAL",
                        "CADASTRO AMBIENTAL", "C P F", "C N P J", "TITULO DE ELEITOR", "TITULO ELEITOR",
                        "CARTEIRA DE TRABALHO", "REGISTRO GERAL"]],
        ["contato",    ["NR TELEFONE", "NRO TELEFONE", "NUMERO TELEFONE", "NUMERO DO TELEFONE", "NR CELULAR",
                        "NRO CELULAR", "NUMERO CELULAR", "NUMERO DO CELULAR", "NR FONE", "NUMERO FONE", "NR WHATSAPP",
                        "NUMERO WHATSAPP"]],
        ["pessoa",     ["NOME DA MAE", "NOME DO PAI", "CRIADO POR", "ALTERADO POR", "INCLUIDO POR", "CADASTRADO POR",
                        "APROVADO POR", "LIBERADO POR", "DIGITADO POR"]]
    ];
    var FORTES = [
        ["credencial", ["SENHA", "PASSWORD", "TOKEN", "SECRET", "APIKEY", "PWD", "PASSWD"]],
        ["bancario",   ["AGENCIA", "PIX", "C/C", "IBAN", "CONTA-CORRENTE", "C/CORRENTE", "AG/CONTA", "AG/CC"]],
        ["nascimento", ["NASCIMENTO", "NASC", "ANIVERSARIO", "NASCTO"]],
        ["documento",  ["CNPJ", "CPF", "CGC", "CNPJ/CPF", "CPF/CNPJ", "CNPJ-CPF", "CPF-CNPJ", "INSCRICAO", "INSC", "INSCR",
                        "IE", "RG", "IDENTIDADE", "CNH", "PIS", "PASEP", "NIT", "NIS", "CTPS", "CEI", "CAEPF", "RENAVAM",
                        "CHASSI", "RNTRC", "ANTT", "NIRF", "CCIR", "SIF", "CRMV", "CREA", "PASSAPORTE", "CEP",
                        "MATRICULA"]]
    ];
    var PALAVRAS = [
        ["contato",     ["EMAIL", "EMAILS", "E-MAIL", "TELEFONE", "TEL", "FONE", "FONES", "CELULAR", "CEL", "FAX",
                         "TEL/CEL", "FONE/FAX", "FONE/CEL", "WHATSAPP", "WHATS", "IP"]],
        ["placa",       ["PLACA", "PLACAS", "PLACA/UF", "PLACA-UF", "CARRETA", "REBOQUE", "SEMIRREBOQUE", "SEMI-REBOQUE"]],
        ["gps",         ["LATITUDE", "LONGITUDE", "COORDENADA", "GPS", "GEOLOCALIZACAO"]],
        ["endereco",    ["ENDERECO", "END", "LOGRADOURO", "LOGR", "RUA", "AVENIDA", "RODOVIA", "ESTRADA", "BAIRRO",
                         "COMPLEMENTO", "COMPL", "RESIDENCIA", "DOMICILIO"]],
        ["propriedade", ["PROPRIEDADE", "PROPRIED", "FAZENDA", "FAZ", "GRANJA", "GRJ", "SITIO", "CHACARA", "ESTANCIA",
                         "GLEBA", "AVIARIO", "NUCLEO", "COMUNIDADE", "DISTRITO"]],
        ["local",       ["MUNICIPIO", "CIDADE", "LOCALIDADE", "MUNIC", "MUN", "CID", "MUNIC/UF", "MUN/UF", "CID/UF",
                         "NATURALIDADE", "PROCEDENCIA"]],
        ["valor",       ["VALOR", "VALORES", "VLR", "VL", "PRECO", "PRECOS", "SALARIO", "SALDO", "LIMITE", "FATURAMENTO",
                         "CUSTO", "CUSTOS", "RECEITA", "DESPESA", "DESPESAS", "REMUNERACAO", "COMISSAO", "FRETE"]],
        ["empresa",     ["CLIENTE", "CLIENTES", "FORNECEDOR", "FORNECEDORES", "RAZAO", "RAZ", "FANTASIA", "FANT",
                         "TRANSPORTADOR", "TRANSPORTADORA", "EMPRESA", "EMP", "EMP/UNI", "DESTINATARIO", "REMETENTE",
                         "EMITENTE", "EMISSOR", "CREDOR", "DEVEDOR", "SACADO", "FAVORECIDO", "CLI/FOR", "CLI/FORN",
                         "CLIFOR", "CLI", "FORN", "TRANSP", "FILIAL", "FIL", "UNIDADE", "COOPERATIVA", "ASSOCIACAO",
                         "INTEGRADORA", "TOMADOR", "EXPEDIDOR", "RECEBEDOR", "PAGADOR", "CEDENTE", "ESTABELECIMENTO",
                         "CONTRATANTE", "CONTRATADO", "CONTRATADA", "PRESTADOR", "DISTRIBUIDOR", "REVENDA", "REVENDEDOR",
                         "ATACADISTA", "FRIGORIFICO", "ABATEDOURO", "LATICINIO", "FABRICANTE", "CONSIGNATARIO",
                         "EMBARCADOR", "SEGURADORA", "CORRETORA"]],
        ["pessoa",      ["INTEGRADO", "INTEGRADOS", "INTEGRADA", "INTEG", "PRODUTOR", "PRODUTORES", "MOTORISTA",
                         "CONDUTOR", "VENDEDOR", "VEND", "REPRESENTANTE", "REPR", "RESPONSAVEL", "RESP", "CONTATO",
                         "AVICULTOR", "SUINOCULTOR", "PECUARISTA", "PISCICULTOR", "CAFEICULTOR", "FRUTICULTOR",
                         "HORTICULTOR", "APICULTOR", "AGRICULTOR", "CRIADOR", "MEEIRO", "PROPRIETARIO", "PROPRIET",
                         "ARRENDATARIO", "ARRENDADOR", "COMPRADOR", "PARCEIRO", "NOME", "FUNCIONARIO", "COLABORADOR",
                         "COLAB", "EMPREGADO", "TRABALHADOR", "USUARIO", "USU", "USR", "LOGIN", "OPERADOR", "DIGITADOR",
                         "AUTOR", "APROVADOR", "SOLICITANTE", "ATENDENTE", "SUPERVISOR", "GERENTE", "COORDENADOR",
                         "ENCARREGADO", "CONSULTOR", "PROMOTOR", "TECNICO", "EXTENSIONISTA", "VETERINARIO", "AGRONOMO",
                         "ZOOTECNISTA", "MAE", "PAI", "CONJUGE", "ESPOSA", "ESPOSO", "SOCIO", "TITULAR", "BENEFICIARIO",
                         "DEPENDENTE", "SEGURADO", "AVALISTA", "FIADOR", "PROCURADOR", "TESTEMUNHA", "ASSOCIADO",
                         "ASSOCIADA", "COOPERADO", "COOPERADA", "CORRENTISTA"]],
        ["produto",     ["PRODUTO", "PRODUTOS", "SUBPRODUTO", "ITEM", "ITENS", "MERCADORIA", "MERCADORIAS", "MERC",
                         "MATERIA", "INSUMO", "SKU", "RACAO", "RACOES", "MEDICAMENTO", "VACINA", "EMBALAGEM",
                         "EMBALAGENS", "PECA", "PECAS", "MARCA", "MARCAS"]]
    ];
    var NAO_CAB = ["PARADA", "MENU", "PROGRAMA", "ARQUIVO", "TABELA", "CAMPO", "COD", "COD.",
                   "CODIGO", "QTD", "QUANT", "QUANTIDADE", "DATA", "TIPO", "PESO", "STATUS", "SITUACAO",
                   "NUMERO", "NR", "NRO", "SEQ", "ID", "CENTRO"];

    var IDS = {
        credencial:  ["senha", "password", "passwd", "token", "secret", "apikey"],
        bancario:    ["agencia", "pix", "contacorrente", "iban"],
        nascimento:  ["nasc", "nascimento", "dtnasc", "datanasc"],
        documento:   ["cnpj", "cpf", "cgc", "rg", "ie", "inscest", "insc", "cnh", "pis", "nit", "ctps", "renavam",
                      "chassi", "nirf", "ccir", "cep", "sif"],
        contato:     ["email", "fone", "telefone", "tel", "fax", "celular", "whats", "whatsapp"],
        placa:       ["placa"],
        gps:         ["lat", "latitude", "lng", "lon", "longitude", "coord", "gps"],
        endereco:    ["ender", "endereco", "logradouro", "rua", "bairro", "compl", "complemento"],
        propriedade: ["propriedade", "fazenda", "granja", "sitio", "nucleo"],
        local:       ["munic", "municipio", "cidade"],
        valor:       ["valor", "vlr", "preco", "salario", "saldo", "limite"],
        produto:     ["produto", "mercadoria", "material", "insumo", "sku", "vitem"],
        empresa:     ["cli", "clifor", "cliente", "razsoc", "razao", "razaosocial", "fantasi", "fantasia", "nomefantasia",
                      "fornec", "fornecedor", "forn", "transp", "transportador", "transportadora", "empresa", "unidade",
                      "filial", "estab", "distribuidor"],
        pessoa:      ["integ", "integrado", "produtor", "motorista", "motora", "condutor", "nome", "vend", "vendedor",
                      "repres", "representante", "usuario", "login", "operador", "func", "funcionario", "colab",
                      "colaborador", "responsavel", "tecnico", "comprador", "proprietario", "avicultor", "socio", "titular"]
    };
    var NAO_ID = ["cod", "codigo", "btn", "lbl", "label", "titulo", "tit", "cab", "chk", "check", "filtro", "pesq", "busca"];

    /* Rotulo do ficticio quando o dado foi achado pelo id do campo */
    var ROTULO_ID = {integ: "Integrado", integrado: "Integrado", produtor: "Produtor", motorista: "Motorista",
                     motora: "Motorista", condutor: "Condutor", colab: "Colaborador", colaborador: "Colaborador",
                     tecnico: "T\u00e9cnico", comprador: "Comprador", proprietario: "Propriet\u00e1rio", avicultor: "Avicultor",
                     razaosocial: "Empresa", nomefantasia: "Empresa", transportadora: "Transportadora",
                     distribuidor: "Distribuidor", rua: "Endere\u00e7o",
                     vend: "Vendedor", vendedor: "Vendedor", repres: "Representante", representante: "Representante",
                     cli: "Cliente", cliente: "Cliente", clifor: "Cliente", razsoc: "Empresa", razao: "Empresa",
                     fornec: "Fornecedor", fornecedor: "Fornecedor", forn: "Fornecedor", transp: "Transportador",
                     transportador: "Transportador", empresa: "Empresa", unidade: "Unidade", filial: "Filial",
                     estab: "Estabelecimento", usuario: "Usu\u00e1rio", login: "Usu\u00e1rio", operador: "Operador",
                     func: "Funcion\u00e1rio", funcionario: "Funcion\u00e1rio", responsavel: "Respons\u00e1vel", socio: "S\u00f3cio",
                     titular: "Titular", propriedade: "Propriedade", fazenda: "Fazenda", granja: "Granja", sitio: "S\u00edtio",
                     nucleo: "N\u00facleo", ender: "Endere\u00e7o", endereco: "Endere\u00e7o", logradouro: "Endere\u00e7o",
                     bairro: "Bairro", compl: "Complemento", complemento: "Complemento", munic: "Cidade",
                     municipio: "Munic\u00edpio", cidade: "Cidade"};

    var PCP = [
        {sel: '#Paradas [id="descricao"]',                    cat: "parada"},
        {sel: '#vobj-empresa option',                         cat: "empresa"},
        {sel: '#vobj-unidade option',                         cat: "empresa", rotulo: "Unidade"},
        {sel: '#Dados [id="descricao"], [id="produto"]',      cat: "produtoDesc"},
        {sel: '#vcodarv option',                              cat: "arvore"},
        {sel: '[id="integ2"]',                                cat: "vazio"},
        {sel: '[id="integ"]',                                 cat: "pessoa", rotulo: "Integrado"},
        {sel: '[id="clifor"]',                                cat: "pessoa", rotulo: "Cliente"},
        {sel: '[id="municipio"]',                             cat: "local"},
        {sel: '[id="placa"]',                                 cat: "placa"}
    ];

    var SEL_AUTOCOMPLETAR = ".ui-autocomplete, .ui-menu, .autocomplete-suggestions, .select2-results, .tt-menu, .dropdown-menu";

    function ftokensCab(vtexto) { return fchave(vtexto).split(/[^A-Z0-9\/-]+/).filter(Boolean); }

    FRASES.forEach(function (vf) { vf[1] = vf[1].map(function (vfrase) { return " " + ftokensCab(vfrase).join(" ") + " "; }); });

    function fcasaLista(vtokens, vlistas) {
        for (var p = 0; p < vlistas.length; p++) {
            var vlista = vlistas[p][1];
            for (var t = 0; t < vtokens.length; t++) {
                for (var w = 0; w < vlista.length; w++) {
                    var vpal = vlista[w];
                    if (vtokens[t] == vpal || (vpal.length >= 6 && vtokens[t].indexOf(vpal) == 0)) { return vlistas[p][0]; }
                }
            }
        }
        return null;
    }

    function fpalavraCat(vtexto) {
        var vtokens = ftokensCab(vtexto);
        if (vtokens.length == 0 || vtokens.length > 6) { return null; }

        var vjunto = " " + vtokens.join(" ") + " ";
        for (var f = 0; f < FRASES.length; f++) {
            for (var j = 0; j < FRASES[f][1].length; j++) { if (vjunto.indexOf(FRASES[f][1][j]) >= 0) { return FRASES[f][0]; } }
        }

        var vforte = fcasaLista(vtokens, FORTES);
        if (vforte) { return vforte; }

        for (var i = 0; i < vtokens.length; i++) { if (NAO_CAB.indexOf(vtokens[i]) >= 0) { return null; } }
        var vsemNome = vtokens.filter(function (vt) { return vt != "NOME"; });
        return fcasaLista(vsemNome, PALAVRAS) || fcasaLista(vtokens, PALAVRAS);
    }

    function fehPalavra(vtexto) {
        var vk = fchave(vtexto).replace(/[:.]+$/, "");
        var vlistas = FORTES.concat(PALAVRAS);
        for (var p = 0; p < vlistas.length; p++) { if (vlistas[p][1].indexOf(vk) >= 0) { return true; } }
        return false;
    }

    function fidInfo(vid) {
        var vtokens = String(vid).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
        var vachado = null;

        for (var i = 0; i < vtokens.length; i++) {
            var vt  = vtokens[i].replace(/\d+$/, "");
            var vt2 = (vt.length > 3 && vt.charAt(0) == "v" ? vt.substring(1) : vt);
            if (NAO_ID.indexOf(vt) >= 0 || NAO_ID.indexOf(vt2) >= 0) { return null; }
            for (var vc in IDS) {
                if (vachado) { break; }
                if (IDS[vc].indexOf(vt) >= 0) { vachado = {cat: vc, rotulo: ROTULO_ID[vt] || null}; }
                else if (IDS[vc].indexOf(vt2) >= 0) { vachado = {cat: vc, rotulo: ROTULO_ID[vt2] || null}; }
            }
        }
        return vachado;
    }

    function fidCat(vid) {
        var vinfo = fidInfo(vid);
        return (vinfo ? vinfo.cat : null);
    }

    /* Titulo da coluna da celula (tambem DataTables com cabecalho em tabela separada) */
    function fmontaCabs(vtab) {
        var vrows = (vtab.tHead && vtab.tHead.rows.length ? vtab.tHead.rows : null);

        if (!vrows || !fnorm(vtab.tHead.textContent)) {
            var vwrap = vtab.closest(".dataTables_wrapper");
            var vcab  = (vwrap ? vwrap.querySelector(".dataTables_scrollHead table") : null);
            vrows = (vcab && vcab.tHead && vcab.tHead.rows.length ? vcab.tHead.rows : null);
        }

        if (!vrows && vtab.rows.length > 0) {
            var vprim = vtab.rows[0];
            var vsoTh = vprim.cells.length > 1 && Array.prototype.every.call(vprim.cells, function (c) { return c.tagName == "TH"; });
            if (vsoTh) { vrows = [vprim]; }
        }

        if (!vrows) {
            var vfixas = Array.prototype.filter.call(vtab.rows, function (r) { return r.classList.contains("header-fixa"); });
            if (vfixas.length == 1) { vrows = vfixas; }
        }

        if (!vrows) { return null; }

        var vgrade = [];
        for (var r = 0; r < vrows.length; r++) {
            var vcol = 0;
            vgrade[r] = vgrade[r] || [];
            for (var c = 0; c < vrows[r].cells.length; c++) {
                var vcel = vrows[r].cells[c];
                while (vgrade[r][vcol] !== undefined) { vcol++; }
                var vtexto = [fchave(vcel.textContent), vcel.textContent];
                for (var i = 0; i < (vcel.colSpan || 1); i++) {
                    for (var j = 0; j < (vcel.rowSpan || 1); j++) {
                        vgrade[r + j] = vgrade[r + j] || [];
                        vgrade[r + j][vcol + i] = vtexto;
                    }
                }
                vcol += (vcel.colSpan || 1);
            }
        }
        return vgrade[vrows.length - 1] || null;
    }

    function fcabecalho(vcel) {
        var vpar = fcabecalhoPar(vcel);
        return (vpar ? vpar[0] : null);
    }

    function fcabecalhoTexto(vcel) {
        var vpar = fcabecalhoPar(vcel);
        return (vpar ? flimpaRotulo(vpar[1]) : null);
    }

    function fcabecalhoPar(vcel) {
        if (!vcel || vcel.tagName != "TD" || vcel.closest("thead,tfoot")) { return null; }
        if (vcel.parentElement && vcel.parentElement.classList.contains("header-fixa")) { return null; }

        var vtab = vcel.closest("table");
        if (!vtab) { return null; }

        var vcabs = vcabCache.get(vtab);
        if (vcabs === undefined) { vcabs = fmontaCabs(vtab); vcabCache.set(vtab, vcabs); }
        if (!vcabs) { return null; }

        var vidx = 0;
        for (var vc = vcel.previousElementSibling; vc; vc = vc.previousElementSibling) { vidx += (vc.colSpan || 1); }
        return vcabs[vidx] || null;
    }

    function fids(vel) {
        var vlista = [];
        for (var vn = 0, ve = vel; ve && vn < 4; vn++, ve = ve.parentElement) {
            if (ve.tagName == "TD" || ve.tagName == "TR" || ve.tagName == "TABLE" || ve.tagName == "BODY" || ve.tagName == "FORM") { break; }
            if ((ve.textContent || "").length > 150) { break; }
            if (ve.id) { vlista.push(ve.id); }
            if (ve.getAttribute && ve.getAttribute("name")) { vlista.push(ve.getAttribute("name")); }
        }
        return vlista;
    }

    /* Rotulo ao lado: <th>Cliente</th><td>X</td>, <td>Cliente:</td><td>X</td>, <b>Cliente:</b> <span>X</span> */
    function ftextoRotulo(vtexto) {
        var vt = String(vtexto).replace(/\s+/g, " ").trim();
        return (vt.length > 0 && vt.length <= 40 ? vt : null);
    }

    function frotuloVizinho(vel) {
        var vcel = vel.closest("td");
        if (vcel && !vcel.closest("thead,tfoot")) {
            var vant = vcel.previousElementSibling;
            if (vant && (vant.tagName == "TH" || /:\s*$/.test(vant.textContent))) { return ftextoRotulo(vant.textContent); }
        }

        for (var vn = 0, ve = vel; ve && vn < 2; vn++, ve = ve.parentElement) {
            if (ve === vcel) { break; }
            var vprev = ve.previousSibling;
            while (vprev && vprev.nodeType === 3 && !vprev.nodeValue.trim()) { vprev = vprev.previousSibling; }
            if (!vprev) { continue; }
            var vtxt = (vprev.nodeType === 3 ? vprev.nodeValue : (vprev.nodeType === 1 ? vprev.textContent : ""));
            if (/:\s*$/.test(vtxt)) {
                var vpedacos = vtxt.split(/[\r\n]/);
                return ftextoRotulo(vpedacos[vpedacos.length - 1]);
            }
            return null;
        }
        return null;
    }

    function fativa(vcat) { return vcat && S.cat[GRUPO_CAT[vcat] || "pessoa"] !== false; }

    function fclassifica(vel) {
        if (!vel || vel.closest("[data-mascara-ui]")) { return {pular: true}; }

        var vtag = vel.tagName;
        if (vtag == "SCRIPT" || vtag == "STYLE" || vtag == "NOSCRIPT" || vtag == "TEXTAREA" || vel.isContentEditable) { return {pular: true}; }

        var vcel = vel.closest("td");
        var vcab = fcabecalho(vcel);
        var vids = fids(vel);

        for (var i = 0; i < S.regras.length; i++) {
            var vr = S.regras[i];
            if ((vr.tipo == "coluna" && vcab && vcab == vr.valor) || (vr.tipo == "id" && vids.indexOf(vr.valor) >= 0)) {
                return (vr.excluir ? {excluido: true} : {cat: "manual", regra: vr, rotulo: vr.nome || flimpaRotulo(vr.valor)});
            }
        }

        for (var p = 0; p < PCP.length; p++) {
            if (vel.closest(PCP[p].sel)) { return (fativa(PCP[p].cat) ? {cat: PCP[p].cat, rotulo: PCP[p].rotulo || null} : null); }
        }

        if (vcab) {
            var vcc = fpalavraCat(vcab);
            if (fativa(vcc)) { return {cat: vcc, rotulo: fcabecalhoTexto(vcel)}; }
        }

        for (var k = 0; k < vids.length; k++) {
            var vci = fidInfo(vids[k]);
            if (vci && fativa(vci.cat)) { return {cat: vci.cat, rotulo: vci.rotulo}; }
        }

        var vrot = frotuloVizinho(vel);
        if (vrot) {
            var vcr = fpalavraCat(vrot);
            if (fativa(vcr)) { return {cat: vcr, rotulo: flimpaRotulo(vrot)}; }
        }

        if (vel.closest(SEL_AUTOCOMPLETAR)) {
            var vfoco = vel.ownerDocument.activeElement;
            if (vfoco && vfoco.tagName == "INPUT") {
                var vcf = fclassifica(vfoco);
                if (vcf && vcf.cat) { return {cat: vcf.cat, rotulo: vcf.rotulo}; }
            }
        }

        return null;
    }

    /* "Cliente: FULANO" no mesmo texto */
    function flinhaRotulo(v) {
        var m = /^(\s*)([^:\r\n]{2,30}?)(\s*:\s*)(\S[\s\S]*)$/.exec(v);
        if (!m) { return null; }

        var vcat = fpalavraCat(m[2]);
        if (!fativa(vcat)) { return null; }

        var vval = ftextoFake(m[4], vcat, false, flimpaRotulo(m[2]));
        return (vval === m[4] ? null : m[1] + m[2] + m[3] + vval);
    }

    /* ---------------------------------------------------------------------
       Aplicacao no DOM (texto, atributos, campos de formulario)
       --------------------------------------------------------------------- */
    function ftrocaNo(vno, vnovo) {
        var vt = {no: vno, orig: vno.nodeValue, fake: vnovo};
        vtrocas.push(vt);
        vporNo.set(vno, vt);
        vno.nodeValue = vnovo;
        if (S.conferir && vno.parentElement) { vno.parentElement.setAttribute("data-mascara-trocado", "1"); }
    }

    function fprocessaNo(vno) {
        var vt = vporNo.get(vno);
        if (vt && vno.nodeValue === vt.fake) { return; }

        var v = vno.nodeValue;
        if (!v || !v.trim()) { return; }

        var vpai = vno.parentElement;
        if (!vpai) { return; }
        if (vpai.tagName == "OPTION" && !vpai.hasAttribute("value")) { return; }

        var vc = fclassifica(vpai);
        if (vc && (vc.pular || vc.excluido)) { return; }

        var vnovo;
        if (vc && vc.cat) {
            if (fehPalavra(v) || /:\s*$/.test(v)) { return; }
            vnovo = ftextoFake(v, vc.cat, !!vc.regra, vc.rotulo);
        } else {
            vnovo = flinhaRotulo(v);
            if (vnovo === null) { vnovo = fglobalTexto(v); }
        }

        if (vnovo !== v) { ftrocaNo(vno, vnovo); }
    }

    function fprocessaAtributos(vel) {
        ["title", "placeholder", "alt"].forEach(function (vnome) {
            var vv = vel.getAttribute(vnome);
            if (!vv) { return; }
            var vn = fglobalTexto(vv);
            if (vn !== vv) { vtrocas.push({el: vel, attr: vnome, orig: vv, fake: vn}); vel.setAttribute(vnome, vn); }
        });
    }

    function fcategoriaInput(vin) {
        var vtipo = (vin.getAttribute("type") || "text").toLowerCase();
        if (["text", "search", "email", "tel", "", "date", "number"].indexOf(vtipo) < 0) { return null; }

        var vc = fclassifica(vin);
        if (!vc || !vc.cat) { return null; }
        if (vtipo == "date" && vc.cat != "nascimento") { return null; }
        if (vtipo == "number" && ["documento", "valor", "bancario"].indexOf(vc.cat) < 0) { return null; }
        return vc;
    }

    function fgaranteCamada() {
        if (!vcamada) {
            vcamada = document.createElement("div");
            vcamada.setAttribute("data-mascara-ui", "1");
            vcamada.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;z-index:2147483646;pointer-events:none;";
        }
        if (!vcamada.isConnected && document.documentElement) { document.documentElement.appendChild(vcamada); }
        return vcamada;
    }

    function fprocessaInput(vin) {
        if (vporInput.get(vin)) { return; }
        var vclass = fcategoriaInput(vin);
        if (!vclass) {
            var vtipo = (vin.getAttribute("type") || "text").toLowerCase();
            if (["text", "search", "email", "tel", ""].indexOf(vtipo) < 0 || !vin.value) { return; }
            if (fglobalTexto(vin.value) === vin.value) { return; }
            vclass = {cat: "global"};
        }

        var vrot = document.createElement("div");
        vrot.style.cssText = "position:absolute;display:none;overflow:hidden;white-space:nowrap;box-sizing:border-box;pointer-events:none;";
        fgaranteCamada().appendChild(vrot);

        var vi = {input: vin, label: vrot, cat: vclass.cat, rotulo: vclass.rotulo, naoAprende: !!vclass.regra, valor: null, fake: null};
        vinputs.push(vi);
        vporInput.set(vin, vi);
        if (!vraf) { vraf = requestAnimationFrame(fquadro); }
    }

    function fcorRgba(v) {
        var m = /rgba?\(([^)]+)\)/.exec(v || "");
        if (!m) { return null; }
        var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
        return [p[0], p[1], p[2], (p.length > 3 ? p[3] : 1)];
    }

    /* Fundo translucido (campo desabilitado de modal) deixaria o dado real aparecer
       por baixo: compoe a cor do campo com a dos elementos atras ate ficar opaca */
    function ffundoOpaco(vel) {
        var vcores = [];
        for (var ve = vel; ve && ve.nodeType === 1; ve = ve.parentElement) {
            var c = fcorRgba(getComputedStyle(ve).backgroundColor);
            if (c && c[3] > 0) { vcores.push(c); if (c[3] >= 1) { break; } }
        }
        var r = [255, 255, 255];
        for (var i = vcores.length - 1; i >= 0; i--) {
            var a = vcores[i][3];
            r = [0, 1, 2].map(function (k) { return vcores[i][k] * a + r[k] * (1 - a); });
        }
        return "rgb(" + r.map(Math.round).join(",") + ")";
    }

    function festiloRotulo(vi) {
        var cs = getComputedStyle(vi.input);
        var vpx = function (v) { return parseFloat(v) || 0; };

        var s = vi.label.style;
        s.font = cs.font;
        s.color = cs.color;
        s.background = ffundoOpaco(vi.input);
        s.textAlign = cs.textAlign;
        s.paddingLeft = "0";
        s.paddingRight = "0";
        s.outline = (S.conferir ? "2px dashed #22a05a" : "none");

        /* Cobre a area do texto (sem borda e padding): campo com rotulo flutuante tem
           padding alto e o texto fica embaixo, nao no meio */
        var vpadTopo = vpx(cs.paddingTop), vpadBase = vpx(cs.paddingBottom);
        vi.caixa = [vpx(cs.borderLeftWidth) + vpx(cs.paddingLeft), vpx(cs.borderTopWidth) + vpadTopo,
                    vpx(cs.borderRightWidth) + vpx(cs.paddingRight), vpx(cs.borderBottomWidth) + vpadBase];
        vi.folga = [Math.min(vpadTopo, 3), Math.min(vpadBase, 3)];
    }

    function fposiciona(vi) {
        var vin = vi.input;
        var vv  = vin.value;

        if (vv !== vi.valor) {
            vi.valor = vv;
            vi.fake  = ftextoFake(vv, vi.cat, vi.naoAprende, vi.rotulo);
            vi.label.textContent = vi.fake;
            festiloRotulo(vi);
        }

        var r = vin.getBoundingClientRect();
        var vvisivel = (vi.fake !== vv && r.width > 0 && r.height > 0 && vin.ownerDocument.activeElement !== vin);

        if (vvisivel) {
            var vtopo = document.elementFromPoint(r.left + Math.min(r.width / 2, 20), r.top + r.height / 2);
            vvisivel = (vtopo === vin || (vtopo && vin.contains(vtopo)));
        }

        if (!vvisivel) { vi.label.style.display = "none"; return; }

        var b = vi.caixa, f = vi.folga;
        var valtura = Math.max(0, r.height - b[1] - b[3]);
        var s = vi.label.style;
        s.display = "block";
        s.left   = (r.left + window.scrollX + b[0]) + "px";
        s.top    = (r.top + window.scrollY + b[1] - f[0]) + "px";
        s.width  = Math.max(0, r.width - b[0] - b[2]) + "px";
        s.height = (valtura + f[0] + f[1]) + "px";
        s.paddingTop = f[0] + "px";
        s.paddingBottom = f[1] + "px";
        s.lineHeight = valtura + "px";
    }

    function fquadro() {
        vraf = 0;
        vinputs = vinputs.filter(function (vi) {
            if (!vi.input.isConnected) { vi.label.remove(); vporInput.delete(vi.input); return false; }
            return true;
        });
        vinputs.forEach(fposiciona);
        if (vligado && vinputs.length > 0) { vraf = requestAnimationFrame(fquadro); }
    }

    /* ---------------------------------------------------------------------
       Logo do cliente: imagem/fundo com "logo" no arquivo, id ou classe (fora a
       do ERP) ou marcada pelo usuario vira um quadro "LOGO DO CLIENTE" do mesmo
       tamanho. A original fica invisivel ate o quadro entrar.
       --------------------------------------------------------------------- */
    var RE_LOGO_ERP = /logo_?erp|erp_?logo|agrosys/i;

    function fcaminho(vurl) {
        try { return new URL(vurl, location.href).pathname; } catch (e) { return String(vurl || ""); }
    }

    function fmarcasLogo(vel) {
        var vt = [];
        for (var vn = 0, ve = vel; ve && ve.nodeType === 1 && vn < 3; vn++, ve = ve.parentElement) {
            vt.push(ve.id || "", (typeof ve.className == "string" ? ve.className : ""));
        }
        return vt.join(" ");
    }

    function fehLogo(vel, vurl) {
        var varq = fcaminho(vurl).split("/").pop();
        var vmarcas = fmarcasLogo(vel) + " " + (vel.getAttribute("alt") || "");
        if (RE_LOGO_ERP.test(varq) || RE_LOGO_ERP.test(vmarcas)) { return false; }
        return /logo/i.test(varq) || /logo/i.test(vmarcas);
    }

    function fmascaraImagem(vel, vurl) {
        var vcam = fcaminho(vurl);
        for (var i = 0; i < S.regras.length; i++) {
            if (S.regras[i].tipo == "imagem" && S.regras[i].valor == vcam) { return !S.regras[i].excluir; }
        }
        return S.cat.logo !== false && fehLogo(vel, vurl);
    }

    function fquadroLogo(w, h) {
        w = Math.max(40, Math.round(w || 160));
        h = Math.max(20, Math.round(h || 60));
        var vfs = Math.max(9, Math.min(Math.round(h / 4), Math.round(w / 10)));
        var vsvg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
                   '<rect x="1" y="1" width="' + (w - 2) + '" height="' + (h - 2) + '" rx="4" fill="#deedf8" stroke="#79b7e7" stroke-width="2" stroke-dasharray="6 4"/>' +
                   '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" ' +
                   'font-weight="700" font-size="' + vfs + '" fill="#2e6e9e">LOGO DO CLIENTE</text></svg>';
        return "data:image/svg+xml," + encodeURIComponent(vsvg);
    }

    function fprocessaImagem(vimg) {
        var vsrc = vimg.getAttribute("src") || "";
        var vreg = vporImg.get(vimg);
        if (vreg && (vsrc === vreg.fake || vsrc === vreg.src)) { return; }
        if (!vsrc || vsrc.indexOf("data:image/svg+xml") == 0 || !fmascaraImagem(vimg, vsrc)) { return; }

        vreg = {img: vimg, src: vsrc, srcset: vimg.getAttribute("srcset"), vis: vimg.style.visibility, fake: null};
        vporImg.set(vimg, vreg);
        vtrocas.push(vreg);
        vimg.style.visibility = "hidden";
        if (vreg.srcset !== null) { vimg.removeAttribute("srcset"); }

        var faplicar = function (w, h) {
            if (vporImg.get(vimg) !== vreg || !vligado) { return; }
            vreg.fake = fquadroLogo(w, h);
            vimg.setAttribute("src", vreg.fake);
            vimg.style.visibility = vreg.vis;
            if (S.conferir) { vimg.setAttribute("data-mascara-trocado", "1"); }
        };

        if (vimg.complete && vimg.naturalWidth) { faplicar(vimg.naturalWidth, vimg.naturalHeight); return; }
        var vpre = new Image();
        vpre.onload  = function () { faplicar(vpre.naturalWidth, vpre.naturalHeight); };
        vpre.onerror = function () { faplicar(vimg.width, vimg.height); };
        vpre.src = vimg.src;
    }

    function fprocessaFundo(vel) {
        if (vporImg.get(vel) || vel.closest("[data-mascara-ui]")) { return; }
        var m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(vel).backgroundImage || "");
        if (!m || m[1].indexOf("data:image/svg+xml") == 0 || !fmascaraImagem(vel, m[1])) { return; }

        var r = vel.getBoundingClientRect();
        var vreg = {fundo: vel, orig: vel.style.backgroundImage, fake: 'url("' + fquadroLogo(r.width, r.height) + '")'};
        vporImg.set(vel, vreg);
        vtrocas.push(vreg);
        vel.style.backgroundImage = vreg.fake;
    }

    function fprocessaImagens(vraiz) {
        if (vraiz.nodeType === 1 && vraiz.tagName == "IMG") { fprocessaImagem(vraiz); return; }
        Array.prototype.forEach.call(vraiz.querySelectorAll("img"), fprocessaImagem);
        var vfundos = vraiz.querySelectorAll('[id*="logo" i], [class*="logo" i]');
        if (vraiz.nodeType === 1 && vraiz.matches('[id*="logo" i], [class*="logo" i]')) { fprocessaFundo(vraiz); }
        Array.prototype.forEach.call(vfundos, fprocessaFundo);
    }

    function fnoDaTroca(vt) { return vt.no || vt.el || vt.img || vt.fundo; }

    function fprocessa(vraiz) {
        if (!vraiz) { return; }
        if (vraiz.nodeType === 3) { fprocessaNo(vraiz); return; }
        if (vraiz.nodeType !== 1 && vraiz.nodeType !== 9) { return; }
        if (vraiz.nodeType === 1 && vraiz.closest("[data-mascara-ui]")) { return; }

        var vdoc = (vraiz.nodeType === 9 ? vraiz : vraiz.ownerDocument);
        var vw   = vdoc.createTreeWalker(vraiz, NodeFilter.SHOW_TEXT);
        while (vw.nextNode()) { fprocessaNo(vw.currentNode); }

        var vlista = vraiz.querySelectorAll("[title],[placeholder],[alt],input");
        if (vraiz.nodeType === 1 && vraiz.matches("[title],[placeholder],[alt],input")) { vlista = [vraiz].concat(Array.prototype.slice.call(vlista)); }

        Array.prototype.forEach.call(vlista, function (vel) {
            if (vel.closest("[data-mascara-ui]")) { return; }
            fprocessaAtributos(vel);
            if (vel.tagName == "INPUT") { fprocessaInput(vel); }
        });

        fprocessaImagens(vraiz);
    }

    function festiloConferir(vliga) {
        if (vliga && !vestiloConferir) {
            vestiloConferir = document.createElement("style");
            vestiloConferir.setAttribute("data-mascara-ui", "1");
            vestiloConferir.textContent = "[data-mascara-trocado]{outline:2px dashed #22a05a !important;outline-offset:-2px !important;}";
        }
        if (vliga && vestiloConferir && !vestiloConferir.isConnected && document.documentElement) { document.documentElement.appendChild(vestiloConferir); }
        if (!vliga && vestiloConferir) { vestiloConferir.remove(); }
    }

    function frestaura() {
        for (var i = vtrocas.length - 1; i >= 0; i--) {
            var vt = vtrocas[i];
            if (vt.no) { if (vt.no.nodeValue === vt.fake) { vt.no.nodeValue = vt.orig; } }
            else if (vt.img) {
                if (vt.fake === null || vt.img.getAttribute("src") === vt.fake) {
                    vt.img.setAttribute("src", vt.src);
                    if (vt.srcset !== null) { vt.img.setAttribute("srcset", vt.srcset); }
                }
                vt.img.style.visibility = vt.vis;
            }
            else if (vt.fundo) { if (vt.fundo.style.backgroundImage === vt.fake) { vt.fundo.style.backgroundImage = vt.orig; } }
            else if (vt.el.getAttribute(vt.attr) === vt.fake) { vt.el.setAttribute(vt.attr, vt.orig); }
        }
        vtrocas = [];
        vporNo = new WeakMap();
        vporImg = new WeakMap();

        vinputs.forEach(function (vi) { vi.label.remove(); });
        vinputs = [];
        vporInput = new WeakMap();

        Array.prototype.forEach.call(document.querySelectorAll("[data-mascara-trocado]"), function (ve) { ve.removeAttribute("data-mascara-trocado"); });
        festiloConferir(false);
    }

    function fobservar() {
        if (!vobs) {
            vobs = new MutationObserver(function (vmuts) {
                vcabCache = new WeakMap();
                vmuts.forEach(function (vm) {
                    if (vm.type == "characterData") { fprocessaNo(vm.target); }
                    else if (vm.type == "attributes") { if (vm.target.tagName == "IMG") { fprocessaImagem(vm.target); } }
                    else { Array.prototype.forEach.call(vm.addedNodes, fprocessa); }
                });
                vobs.takeRecords();
                if (vtrocas.length > 30000) { vtrocas = vtrocas.filter(function (vt) { return fnoDaTroca(vt).isConnected; }); }
            });
        }
        vobs.observe(document, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["src"]});
    }

    function fmarcaProtecao() {
        var vh = document.documentElement;
        if (!vh) { return; }
        vh.setAttribute("data-mascara-protege", (vligado && S.protege ? "1" : "0"));
    }

    function fligar() {
        if (vligado) { return; }
        vligado = true;
        vcabCache = new WeakMap();
        festiloConferir(S.conferir);
        fprocessa(document);
        fobservar();
        fmarcaProtecao();
    }

    function fdesligar() {
        if (!vligado) { return; }
        vligado = false;
        if (vobs) { vobs.disconnect(); }
        frestaura();
        fescondePreview();
        fmarcaProtecao();
    }

    function frefazer() {
        if (!vligado) { return; }
        if (vobs) { vobs.disconnect(); }
        frestaura();
        vcabCache = new WeakMap();
        vregexSujo = true;
        festiloConferir(S.conferir);
        fprocessa(document);
        fobservar();
        fmarcaProtecao();
    }

    function fpassaGlobal() {
        clearTimeout(vglobalTimer);
        vglobalTimer = setTimeout(function () {
            if (!vligado) { return; }
            if (vobs) { vobs.disconnect(); }
            vcabCache = new WeakMap();
            fprocessa(document);
            fobservar();
        }, 300);
    }

    function fatualizaEstado() {
        if (S.ativo && fsitePermitido()) { fligar(); } else { fdesligar(); }
        fmarcaProtecao();
        fmarcaLocal(vligado ? "1" : "0");
        fpdf();
        fliberaInicio();
    }

    /* ---------------------------------------------------------------------
       Aviso na tela
       --------------------------------------------------------------------- */
    function ftoast(vmsg, vcor) {
        var vt = document.createElement("div");
        vt.setAttribute("data-mascara-ui", "1");
        vt.textContent = vmsg;
        vt.style.cssText = "position:fixed;left:50%;bottom:50px;transform:translateX(-50%);z-index:2147483647;" +
                           "background:" + (vcor || "#2b4184") + ";color:#fff;font:13px 'Segoe UI',Roboto,Arial,sans-serif;" +
                           "min-width:260px;max-width:480px;padding:8px 16px;border-radius:4px;box-shadow:0 4px 14px rgba(0,0,0,.25);pointer-events:none;";
        (document.body || document.documentElement).appendChild(vt);
        setTimeout(function () { vt.remove(); }, 3000);
    }

    /* ---------------------------------------------------------------------
       Protecao: botao de gravacao travado (a requisicao e barrada no protege.js)
       --------------------------------------------------------------------- */
    var VERBOS_BOTAO = ["GRAVAR", "GRAVA", "SALVAR", "SALVA", "INCLUIR", "INCLUI", "EXCLUIR", "EXCLUI", "CONFIRMAR",
                        "CONFIRMA", "DELETAR", "DELETA", "EFETIVAR", "EFETIVA", "ESTORNAR",
                        "ESTORNA", "APROVAR", "APROVA", "ENCERRAR", "ENCERRA", "REABRIR", "REABRE", "IMPORTAR"];

    function fbotaoGrava(vb) {
        var vtexto = [vb.value, (vb.textContent || "").substring(0, 40), vb.id, vb.title,
                      vb.getAttribute("name"), vb.getAttribute("onclick")].join(" ");
        var vtokens = fsemAcento(String(vtexto).replace(/([a-z])([A-Z])/g, "$1 $2")).toUpperCase().split(/[^A-Z]+/);
        for (var i = 0; i < vtokens.length; i++) { if (VERBOS_BOTAO.indexOf(vtokens[i]) >= 0) { return true; } }
        return false;
    }

    function favisoBloqueio() { ftoast("Prote\u00e7\u00e3o ativa: altera\u00e7\u00e3o bloqueada. Desative (Alt+Shift+M) para salvar.", "#b42318"); }

    var vbloqueios = 0;

    document.addEventListener("mascaraerp-bloqueado", function () { vbloqueios++; if (vligado) { favisoBloqueio(); } }, true);

    function fmensagemFake(vtexto) {
        return vtexto.split(/(\r?\n)/).map(function (vl) {
            if (!vl.trim()) { return vl; }
            var vr = flinhaRotulo(vl);
            return (vr === null ? fglobalTexto(vl) : vr);
        }).join("");
    }

    document.addEventListener("mascaraerp-msg", function (ev) {
        if (!vligado || typeof ev.detail != "string" || !document.documentElement) { return; }
        var vnovo = fmensagemFake(ev.detail);
        if (vnovo !== ev.detail) { document.documentElement.setAttribute("data-mascara-msg", vnovo); }
    }, true);

    document.addEventListener("click", function (ev) {
        if (ev.altKey || !vligado || !S.protege) { return; }
        var vb = (ev.target && ev.target.closest ? ev.target.closest("button, input[type=button], input[type=submit], input[type=image], a, [role=button], [onclick]") : null);
        if (!vb || vb.closest("[data-mascara-ui]")) { return; }
        if (fbotaoGrava(vb)) {
            ev.preventDefault();
            ev.stopPropagation();
            ev.stopImmediatePropagation();
            vbloqueios++;
            favisoBloqueio();
        }
    }, true);

    /* ---------------------------------------------------------------------
       Alt+clique: marca/desmarca o campo ou a coluna em todas as telas
       Segurando Alt, o alvo aparece destacado antes do clique
       --------------------------------------------------------------------- */
    function festaMascarado(vel) {
        if (vel.tagName == "INPUT") { return !!vporInput.get(vel); }
        if (vel.tagName == "IMG") { return !!vporImg.get(vel); }
        var vw = document.createTreeWalker(vel, NodeFilter.SHOW_TEXT);
        while (vw.nextNode()) {
            var vt = vporNo.get(vw.currentNode);
            if (vt && vw.currentNode.nodeValue === vt.fake) { return true; }
        }
        return false;
    }

    function fdescreveAlvo(valvo) {
        var vel = (valvo && valvo.nodeType === 1 ? valvo : (valvo ? valvo.parentElement : null));
        if (!vel || vel.closest("[data-mascara-ui]") || vel === document.body || vel === document.documentElement) { return null; }

        if (vel.tagName == "IMG" && vel.getAttribute("src")) {
            var vimgReg = vporImg.get(vel);
            var vcam = fcaminho(vimgReg ? vimgReg.src : vel.getAttribute("src"));
            var vrImg = {tipo: "imagem", valor: vcam, rotulo: "Imagem " + vcam.split("/").pop(), cat: "logo"};
            var vidxImg = -1;
            for (var j = 0; j < S.regras.length; j++) { if (S.regras[j].tipo == "imagem" && S.regras[j].valor == vcam) { vidxImg = j; } }
            return {el: vel, celula: null, regra: vrImg, idx: vidxImg, acao: (vidxImg >= 0 ? "desfazer" : (vimgReg ? "naoMascarar" : "mascarar"))};
        }

        var vcel = vel.closest("td");
        var vcab = fcabecalho(vcel);
        var vregra = null;

        if (vcab) {
            vregra = {tipo: "coluna", valor: vcab, rotulo: "Coluna " + vcab, cat: fpalavraCat(vcab) || "pessoa", nome: fcabecalhoTexto(vcel)};
            vel = vcel;
        } else {
            var vids = fids(vel);
            if (vids.length > 0) {
                vregra = {tipo: "id", valor: vids[0], rotulo: "Campo " + vids[0], cat: fidCat(vids[0]) || "pessoa", nome: flimpaRotulo(frotuloVizinho(vel))};
            } else {
                var vtexto = fnorm(vel.textContent);
                if (vtexto && vtexto.length <= 120) {
                    vregra = {tipo: "texto", valor: vtexto, rotulo: "Texto " + vtexto.substring(0, 40), cat: "pessoa"};
                }
            }
        }

        if (!vregra) { return null; }

        var vidx = -1;
        for (var i = 0; i < S.regras.length; i++) { if (S.regras[i].tipo == vregra.tipo && S.regras[i].valor == vregra.valor) { vidx = i; } }

        var vacao = (vidx >= 0 ? "desfazer" : (festaMascarado(vel) ? "naoMascarar" : "mascarar"));
        return {el: vel, celula: (vcab ? vcel : null), regra: vregra, idx: vidx, acao: vacao};
    }

    var ROTULO_ACAO = {mascarar: "Alt+clique: mascarar", naoMascarar: "Alt+clique: N\u00c3O mascarar", desfazer: "Alt+clique: desfazer"};

    function fescondePreview() { if (vpreview) { vpreview.style.display = "none"; } }

    function fmostraPreview(valvo) {
        var vd = fdescreveAlvo(valvo);
        if (!vd) { fescondePreview(); return; }

        if (!vpreview) {
            vpreview = document.createElement("div");
            vpreview.innerHTML = "<span></span>";
            vpreview.style.cssText = "position:absolute;display:none;box-sizing:border-box;border:2px solid #ff4500;" +
                                     "background:rgba(255,69,0,0.08);pointer-events:none;";
            vpreview.firstChild.style.cssText = "position:absolute;left:-2px;bottom:100%;white-space:nowrap;background:#ff4500;color:#fff;" +
                                                "font:600 11px 'Segoe UI',Arial,sans-serif;padding:2px 6px;border-radius:3px 3px 0 0;";
        }
        fgaranteCamada().appendChild(vpreview);

        var r = vd.el.getBoundingClientRect();
        var vtopo = r.top, vbase = r.bottom;

        if (vd.celula) {
            var vbloco = vd.celula.closest(".dataTables_wrapper") || vd.celula.closest("table");
            var rb = vbloco.getBoundingClientRect();
            vtopo = Math.max(rb.top, 0);
            vbase = Math.min(rb.bottom, window.innerHeight);
        }

        var s = vpreview.style;
        s.display = "block";
        s.left   = (r.left + window.scrollX) + "px";
        s.top    = (vtopo + window.scrollY) + "px";
        s.width  = r.width + "px";
        s.height = Math.max(0, vbase - vtopo) + "px";
        vpreview.firstChild.textContent = ROTULO_ACAO[vd.acao] + " - " + vd.regra.rotulo;
        if (vtopo < 20) { vpreview.firstChild.style.bottom = "auto"; vpreview.firstChild.style.top = "0"; }
        else { vpreview.firstChild.style.top = "auto"; vpreview.firstChild.style.bottom = "100%"; }
    }

    function fmarcar(valvo) {
        var vd = fdescreveAlvo(valvo);
        if (!vd) { ftoast("Nada para marcar aqui"); return; }

        var vlista = S.regras.slice();
        var vmsg;

        if (vd.acao == "desfazer") {
            vlista.splice(vd.idx, 1);
            vmsg = vd.regra.rotulo + ": marca\u00e7\u00e3o desfeita";
        } else if (vd.acao == "naoMascarar") {
            vd.regra.excluir = true;
            vlista.push(vd.regra);
            vmsg = vd.regra.rotulo + ": N\u00c3O mascarar";
            if (vd.regra.tipo == "texto") { fesqueceNome(vd.regra.valor); }
        } else {
            vlista.push(vd.regra);
            vmsg = vd.regra.rotulo + ": mascarar";
        }

        try { chrome.storage.local.set({regras: vlista}); } catch (e) {}
        fescondePreview();
        ftoast(vmsg);
    }

    /* ---------------------------------------------------------------------
       Botao direito > Generic Mask > Mascarar isto / Nao mascarar isto
       --------------------------------------------------------------------- */
    var valvoMenu = null;

    document.addEventListener("contextmenu", function (ev) { valvoMenu = ev.target; }, true);

    /* Sem a marcacao do usuario, o dado seria mascarado pela deteccao automatica? */
    function fautomatico(vd) {
        if (vd.regra.tipo == "texto" && S.nomes[vd.regra.valor]) { return true; }
        if (vd.regra.tipo == "imagem") { return S.cat.logo !== false && fehLogo(vd.el, vd.regra.valor); }

        var valvo = vd.el;
        if (valvo.tagName != "INPUT") {
            var vw = document.createTreeWalker(valvo, NodeFilter.SHOW_TEXT);
            while (vw.nextNode()) { if (vw.currentNode.nodeValue.trim()) { valvo = vw.currentNode.parentElement; break; } }
        }

        var vsalva = S.regras;
        var vc = null;
        S.regras = vsalva.filter(function (vr) { return !(vr.tipo == vd.regra.tipo && vr.valor == vd.regra.valor); });
        try { vc = fclassifica(valvo); } finally { S.regras = vsalva; }
        return !!(vc && vc.cat);
    }

    function fmarcarComo(valvo, vmodo) {
        if (!vligado) {
            ftoast(fsitePermitido() ? "Ative a prote\u00e7\u00e3o primeiro (Alt+Shift+M)"
                                    : "Site n\u00e3o liberado: painel do Generic Mask > Liberar este site");
            return;
        }

        var vd = fdescreveAlvo(valvo);
        if (!vd) { ftoast("Nada para marcar aqui"); return; }

        var vatual = (vd.idx >= 0 ? S.regras[vd.idx] : null);
        var vmascarado = festaMascarado(vd.el);
        var vlista = S.regras.slice();
        if (vatual) { vlista.splice(vd.idx, 1); }

        if (vmodo == "mascarar") {
            if ((vatual && !vatual.excluir) || (!vatual && vmascarado)) { ftoast(vd.regra.rotulo + ": j\u00e1 est\u00e1 mascarado"); return; }
            vlista.push(vd.regra);
            ftoast(vd.regra.rotulo + ": mascarado em todas as telas");
        } else {
            if ((vatual && vatual.excluir) || (!vatual && !vmascarado)) { ftoast(vd.regra.rotulo + ": j\u00e1 aparece o dado real"); return; }
            if (!vatual || fautomatico(vd)) {
                vd.regra.excluir = true;
                vlista.push(vd.regra);
                if (vd.regra.tipo == "texto") { fesqueceNome(vd.regra.valor); }
            }
            ftoast(vd.regra.rotulo + ": N\u00c3O mascarar" + (vd.regra.tipo == "coluna" ? " em todas as telas (desfazer: painel > Ajustes manuais)" : ""));
        }

        try { chrome.storage.local.set({regras: vlista}); } catch (e) {}
        fescondePreview();
    }

    function fmenu(vmodo, valvo) { fmarcarComo(valvo || valvoMenu, vmodo); }

    try {
        chrome.runtime.onMessage.addListener(function (vmsg) {
            if (vmsg && (vmsg.mascaraMenu == "mascarar" || vmsg.mascaraMenu == "naoMascarar")) { fmenu(vmsg.mascaraMenu); }
            if (vmsg && typeof vmsg.gmAviso == "string" && window === window.top) { ftoast(vmsg.gmAviso, "#b42318"); }
        });
    } catch (e) {}

    /* Lido pelo painel (chrome.scripting, mundo isolado): situacao deste frame */
    function finfo() {
        var vqtd = 0;
        vtrocas.forEach(function (vt) {
            var vno = fnoDaTroca(vt);
            if (!vno.isConnected) { return; }
            if (vt.no ? vt.no.nodeValue === vt.fake : (vt.img ? vt.img.getAttribute("src") === vt.fake : (vt.fundo ? true : vt.el.getAttribute(vt.attr) === vt.fake))) { vqtd++; }
        });
        vinputs.forEach(function (vi) { if (vi.input.isConnected && vi.fake !== vi.valor) { vqtd++; } });
        return {origem: vorigem, erp: vpareceErp, permitido: fsitePermitido(), ligado: vligado, trocas: vqtd, bloqueios: vbloqueios};
    }

    window.__mascaraERPInfo = finfo;
    window.__mascaraERPMenu = fmenu;

    document.addEventListener("click", function (ev) {
        if (!ev.altKey || !vligado) { return; }
        ev.preventDefault();
        ev.stopPropagation();
        ev.stopImmediatePropagation();
        fmarcar(ev.target);
    }, true);

    document.addEventListener("mousemove", function (ev) {
        if (!vligado || !ev.altKey) { if (vpreview && vpreview.style.display != "none") { fescondePreview(); } return; }
        fmostraPreview(ev.target);
    }, true);

    document.addEventListener("keyup", function (ev) { if (ev.key == "Alt") { fescondePreview(); } }, true);
    window.addEventListener("blur", fescondePreview);

    /* ---------------------------------------------------------------------
       Estado (chrome.storage): painel e outras janelas mudam, todas seguem
       --------------------------------------------------------------------- */
    function ftermos(vtexto) {
        return String(vtexto || "").split(/\r?\n/).map(function (vl) {
            var vp = vl.split("=");
            if (vp.length < 2) { return null; }
            var vreal = vp[0].trim(), vfake = vp.slice(1).join("=").trim();
            return (vreal ? [vreal, vfake] : null);
        }).filter(Boolean);
    }

    function faplica(vall, vparcial) {
        if ("ativo" in vall) { S.ativo = !!vall.ativo; }
        if ("cat" in vall) { S.cat = Object.assign({}, CATS_PADRAO, vall.cat || {}); }
        if ("termos" in vall) { S.termos = ftermos(vall.termos); }
        if ("regras" in vall) { S.regras = vall.regras || []; }
        if ("sites" in vall) { S.sites = vall.sites || []; }
        if ("protege" in vall) { S.protege = (vall.protege !== false); }
        if ("conferir" in vall) { S.conferir = !!vall.conferir; }
        if ("arquivos" in vall) { S.arquivos = (vall.arquivos !== false); }
        if (!vparcial) {
            for (var k in vall) {
                if (k.indexOf("n:") == 0) { S.nomes[k.substring(2)] = vall[k]; }
                else if (k.indexOf("f:") == 0) { fguardaNumero(k, vall[k]); }
            }
        }
        vregexSujo = true;
    }

    /* Tela do ERP (/webpro/, /sistema/) libera o site inteiro: o shell do ERP passa a ser mascarado tambem */
    function faprendeSite() {
        if (!vpareceErp || vorigem === "" || S.sites.indexOf(vorigem) >= 0) { return; }
        var vnovos = S.sites.concat([vorigem]);
        S.sites = vnovos;
        try { chrome.storage.local.set({sites: vnovos}); } catch (e) {}
    }

    try {
        chrome.storage.local.get(null, function (vall) {
            faplica(vall || {}, false);
            var fsegue = function () {
                faprendeSite();
                fatualizaEstado();
            };
            try {
                chrome.storage.session.get(null, function (vsessao) {
                    if (!chrome.runtime.lastError && vsessao) { faplica(vsessao, false); }
                    fpanico(!!(vsessao && vsessao.panico));
                    fsegue();
                });
            } catch (e) { fsegue(); }
        });

        chrome.storage.onChanged.addListener(function (vmud, varea) {
            if (varea !== "local" && varea !== "session") { return; }

            var vconfig = {};
            var vtemConfig = false;
            var vtemNomes = false;

            for (var k in vmud) {
                if (k == "panico") { fpanico(!!vmud[k].newValue); continue; }
                if (k.indexOf("f:") == 0) { fnumeroMudou(k, vmud[k].newValue); continue; }
                if (k.indexOf("n:") == 0) {
                    if (vmud[k].newValue !== undefined) { S.nomes[k.substring(2)] = vmud[k].newValue; }
                    else { delete S.nomes[k.substring(2)]; }
                    vtemNomes = true;
                    vregexSujo = true;
                } else {
                    vconfig[k] = vmud[k].newValue;
                    vtemConfig = true;
                }
            }

            if (vtemConfig) { faplica(vconfig, true); }

            if ("ativo" in vmud || "sites" in vmud) {
                var vantes = vligado;
                fatualizaEstado();
                if (vantes && vligado && vtemConfig) { frefazer(); }
                return;
            }
            if (vtemConfig) { frefazer(); fmarcaProtecao(); fpdf(); return; }
            if (vtemNomes) { fpassaGlobal(); }
        });
    } catch (e) {}
})();
