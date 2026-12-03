/* =============================================================================
   Generic Mask - protecao contra gravacao (roda no mundo da pagina)
   Com a mascara ligada (atributo data-mascara-protege="1" no <html>, posto pelo
   mascara.js), barra o que chama procedimento de gravacao do ERP (p_grava,
   p_excluir, pSetX...): XHR, fetch, sendBeacon, envio de formulario, troca de
   endereco (location.href/assign/replace, link), window.open e src de iframe.
   GET que escapa daqui (iframe ainda about:blank, imagem) e barrado pela regra
   de rede do fundo.js.
   ============================================================================= */
(function () {
    "use strict";

    if (window.__mascaraProtege) { return; }
    window.__mascaraProtege = true;

    function fmensagemMascarada(v) {
        var vh = document.documentElement;
        if (v === undefined || v === null || !vh) { return v; }
        var vtexto = String(v);
        try {
            vh.removeAttribute("data-mascara-msg");
            document.dispatchEvent(new CustomEvent("mascaraerp-msg", {detail: vtexto}));
            var vsaida = vh.getAttribute("data-mascara-msg");
            vh.removeAttribute("data-mascara-msg");
            return (vsaida === null ? vtexto : vsaida);
        } catch (e) { return vtexto; }
    }

    var valertOrig   = window.alert;
    var vconfirmOrig = window.confirm;
    var vpromptOrig  = window.prompt;

    window.alert   = function (v) { return valertOrig.call(window, fmensagemMascarada(v)); };
    window.confirm = function (v) { return vconfirmOrig.call(window, fmensagemMascarada(v)); };
    window.prompt  = function (v, vpadrao) { return vpromptOrig.call(window, fmensagemMascarada(v), vpadrao); };

    var VERBOS = ["GRAVA", "GRAVAR", "SALVA", "SALVAR", "INCLUI", "INCLUIR", "EXCLUI", "EXCLUIR", "ALTERA", "ALTERAR",
                  "DELETA", "DELETAR", "CONFIRMA", "CONFIRMAR", "EFETIVA", "EFETIVAR", "ESTORNA", "ESTORNAR",
                  "APROVA", "APROVAR", "ENCERRA", "ENCERRAR", "REABRE", "REABRIR", "CANCELA", "CANCELAR",
                  "REMOVE", "REMOVER", "IMPORTA", "IMPORTAR", "SET", "INSERT", "UPDATE", "DELETE"];
    var NOMES_ACAO = /^(v?acao|v?opcao|v?modo|vpad_proc|v?proc|vtipo_acao|v?operacao)$/i;

    function fmarca(vw) {
        try {
            var vh = vw.document.documentElement;
            return (vh ? vh.getAttribute("data-mascara-protege") : null);
        } catch (e) { return null; }
    }

    /* Frame novo ou pop-up recem-aberto: enquanto o mascara.js nao marca o proprio
       documento, vale a marca de quem o contem ou abriu */
    function fligado() {
        var vpropria = fmarca(window);
        if (vpropria !== null) { return vpropria == "1"; }

        var vw = window;
        for (var i = 0; i < 10; i++) {
            var vpai = null;
            try { vpai = vw.parent; } catch (e) {}
            if (!vpai || vpai === vw) { break; }
            vw = vpai;
            if (fmarca(vw) == "1") { return true; }
        }

        try { if (window.opener && fmarca(window.opener) == "1") { return true; } } catch (e) {}
        return false;
    }

    function ftokens(v) {
        return String(v).replace(/([a-z])([A-Z])/g, "$1 $2").toUpperCase().split(/[^A-Z]+/).filter(Boolean);
    }

    function fvalorGrava(vnome, vvalor) {
        var vt = ftokens(vvalor);
        if (vt.length == 0) { return false; }

        var vi = 0;
        if ((vt[0] == "P" || vt[0] == "ZP") && vt.length > 1 && /^z?p[_A-Z]/.test(String(vvalor).trim())) { vi = 1; }
        else if (!NOMES_ACAO.test(String(vnome))) { return false; }

        return VERBOS.indexOf(vt[vi]) >= 0;
    }

    function fachata(vobj, vprefixo, vlista, vnivel) {
        if (vnivel > 5) { return; }
        Object.keys(vobj).forEach(function (k) {
            var v = vobj[k];
            var vnome = (Array.isArray(vobj) ? vprefixo : k);
            if (v !== null && typeof v == "object") { fachata(v, vnome, vlista, vnivel + 1); }
            else { vlista.push([vnome, String(v)]); }
        });
    }

    function fparams(vurl, vcorpo) {
        var vlista = [];

        try {
            if (vurl) {
                var vu = new URL(String(vurl), location.href);
                vu.searchParams.forEach(function (v, k) { vlista.push([k, v]); });
            }
        } catch (e) {}

        try {
            if (typeof vcorpo == "string") {
                var vjson;
                if (/^\s*[\[{]/.test(vcorpo)) { try { vjson = JSON.parse(vcorpo); } catch (e) {} }
                if (vjson !== null && typeof vjson == "object") { fachata(vjson, "", vlista, 0); }
                else { new URLSearchParams(vcorpo).forEach(function (v, k) { vlista.push([k, v]); }); }
            } else if (vcorpo instanceof URLSearchParams || vcorpo instanceof FormData) {
                vcorpo.forEach(function (v, k) { vlista.push([k, typeof v == "string" ? v : ""]); });
            }
        } catch (e) {}

        return vlista;
    }

    function fgrava(vurl, vcorpo) {
        var vlista = fparams(vurl, vcorpo);
        for (var i = 0; i < vlista.length; i++) { if (fvalorGrava(vlista[i][0], vlista[i][1])) { return true; } }
        return false;
    }

    function fmetodoEnvia(vmetodo) {
        var vm = String(vmetodo || "GET").toUpperCase();
        return vm != "GET" && vm != "HEAD" && vm != "DIALOG";
    }

    var METODOS_ALTERA = ["PUT", "PATCH", "DELETE"];
    var NOME_SENHA = /senha|passw|^v?pass$|^v?pwd$/i;

    function fcorpoLegivel(vcorpo) {
        return vcorpo === null || vcorpo === undefined || typeof vcorpo == "string" ||
               vcorpo instanceof URLSearchParams || vcorpo instanceof FormData;
    }

    function fcredencial(vcorpo) {
        var vlista = fparams(null, vcorpo);
        for (var i = 0; i < vlista.length; i++) { if (NOME_SENHA.test(vlista[i][0])) { return true; } }
        return false;
    }

    function fbarra(vmetodo, vurl, vcorpo) {
        if (!fligado()) { return false; }
        var vm = String(vmetodo || "GET").toUpperCase();
        var vgrava = METODOS_ALTERA.indexOf(vm) >= 0 || fgrava(vurl, vcorpo) ||
                     (fmetodoEnvia(vm) && (!fcorpoLegivel(vcorpo) || fcredencial(vcorpo)));
        if (!vgrava) { return false; }
        try { document.dispatchEvent(new CustomEvent("mascaraerp-bloqueado")); } catch (e) {}
        return true;
    }

    /* XHR (inclusive $.ajax) */
    var vopen = XMLHttpRequest.prototype.open;
    var vsend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (vmetodo, vurl) {
        this.__mascaraMetodo = vmetodo;
        this.__mascaraUrl = vurl;
        return vopen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function (vcorpo) {
        if (fbarra(this.__mascaraMetodo, this.__mascaraUrl, vcorpo)) {
            var vxhr = this;
            setTimeout(function () {
                try { vxhr.dispatchEvent(new ProgressEvent("error")); } catch (e) {}
                try { vxhr.dispatchEvent(new ProgressEvent("loadend")); } catch (e) {}
            }, 0);
            return;
        }
        return vsend.apply(this, arguments);
    };

    /* fetch */
    if (window.fetch) {
        var vfetch = window.fetch;
        window.fetch = function (vinput, vinit) {
            var vrequest = (vinput && typeof vinput == "object" && "url" in vinput ? vinput : null);
            var vurl = (vrequest ? vrequest.url : vinput);
            var vmetodo = (vinit && vinit.method) || (vrequest && vrequest.method) || "GET";
            var vcorpo = (vinit && vinit.body !== undefined && vinit.body !== null ? vinit.body : (vrequest && vrequest.body ? vrequest : null));
            if (fbarra(vmetodo, vurl, vcorpo)) { return Promise.reject(new TypeError("Generic Mask: gravacao bloqueada")); }
            return vfetch.apply(this, arguments);
        };
    }

    /* sendBeacon */
    if (navigator.sendBeacon) {
        var vbeacon = navigator.sendBeacon;
        navigator.sendBeacon = function (vurl, vdados) {
            if (fbarra("POST", vurl, vdados)) { return false; }
            return vbeacon.apply(this, arguments);
        };
    }

    /* Formulario */
    var vsubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () {
        var vcorpo = null;
        try { vcorpo = new FormData(this); } catch (e) {}
        if (fbarra(this.getAttribute("method"), this.getAttribute("action"), vcorpo)) { return; }
        return vsubmit.apply(this, arguments);
    };

    document.addEventListener("submit", function (ev) {
        var vform = ev.target;
        var vcorpo = null;
        try { vcorpo = new FormData(vform, ev.submitter || undefined); } catch (e) { try { vcorpo = new FormData(vform); } catch (e2) {} }
        var vbotao = ev.submitter;
        var vmetodo = (vbotao && vbotao.getAttribute("formmethod")) || (vform.getAttribute && vform.getAttribute("method"));
        var vacao = (vbotao && vbotao.getAttribute("formaction")) || (vform.getAttribute && vform.getAttribute("action"));
        if (fbarra(vmetodo, vacao, vcorpo)) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
        }
    }, true);

    /* Troca de endereco: location.href/assign/replace, link, formulario GET */
    if (window.navigation && window.navigation.addEventListener) {
        window.navigation.addEventListener("navigate", function (ev) {
            if (!ev.cancelable) { return; }
            if (fbarra(ev.formData ? "POST" : "GET", ev.destination && ev.destination.url, ev.formData || null)) { ev.preventDefault(); }
        });
    }

    /* window.open */
    var vjanela = window.open;
    window.open = function (vurl) {
        if (fbarra("GET", vurl, null)) { return null; }
        return vjanela.apply(this, arguments);
    };

    /* src de iframe/frame */
    [window.HTMLIFrameElement, window.HTMLFrameElement].forEach(function (vclasse) {
        if (!vclasse) { return; }
        var vdesc = Object.getOwnPropertyDescriptor(vclasse.prototype, "src");
        if (!vdesc || !vdesc.set || !vdesc.configurable) { return; }
        Object.defineProperty(vclasse.prototype, "src", {
            configurable: true,
            enumerable: vdesc.enumerable,
            get: vdesc.get,
            set: function (v) {
                if (fbarra("GET", v, null)) { return; }
                vdesc.set.call(this, v);
            }
        });
    });

    var vsetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (vnome, vvalor) {
        if ((this.tagName == "IFRAME" || this.tagName == "FRAME") && String(vnome).toLowerCase() == "src" && fbarra("GET", vvalor, null)) { return; }
        return vsetAttr.apply(this, arguments);
    };
})();
