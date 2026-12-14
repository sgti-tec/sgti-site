// Função serverless do formulário de contato do site SGTI.
// Recebe POST JSON e envia e-mail via Resend para contato@sgti.tec.br.
// A chave fica só no servidor (variável RESEND_API_KEY na Vercel).

function limpar(valor, max) {
  return String(valor == null ? '' : valor).trim().slice(0, max);
}

function escaparHtml(texto) {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Método não permitido.' });
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = null; }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, error: 'Dados inválidos.' });
  }
  if (limpar(body.website, 200)) {
    return res.status(200).json({ ok: true });
  }
  const nome = limpar(body.nome, 120);
  const email = limpar(body.email, 160);
  const empresa = limpar(body.empresa, 160);
  const telefone = limpar(body.telefone, 40);
  const mensagem = limpar(body.mensagem, 4000);
  if (!nome || !mensagem) {
    return res.status(400).json({ ok: false, error: 'Preencha nome e mensagem.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return res.status(400).json({ ok: false, error: 'Informe um e-mail válido.' });
  }
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('RESEND_API_KEY não configurada.');
    return res.status(500).json({ ok: false, error: 'Envio indisponível no momento.' });
  }
  const texto = ['Novo pedido de proposta pelo site sgti.tec.br', '', 'Nome: ' + nome, 'E-mail: ' + email, 'Empresa: ' + (empresa || '-'), 'Telefone / WhatsApp: ' + (telefone || '-'), '', 'Mensagem:', mensagem].join('\n');
  const html = '<p><strong>Novo pedido de proposta pelo site sgti.tec.br</strong></p>' + '<p><strong>Nome:</strong> ' + escaparHtml(nome) + '<br><strong>E-mail:</strong> ' + escaparHtml(email) + '<br><strong>Empresa:</strong> ' + escaparHtml(empresa || '-') + '<br><strong>Telefone / WhatsApp:</strong> ' + escaparHtml(telefone || '-') + '</p>' + '<p><strong>Mensagem:</strong></p><p>' + escaparHtml(mensagem).replace(/\n/g, '<br>') + '</p>';
  try {
    const resposta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Site SGTI <site@sgti.tec.br>',
        to: ['contato@sgti.tec.br'],
        reply_to: email,
        subject: 'Pedido de proposta pelo site - ' + nome,
        text: texto,
        html: html
      })
    });
    if (!resposta.ok) {
      const detalhe = await resposta.text().catch(function () { return ''; });
      console.error('Resend recusou o envio:', resposta.status, detalhe.slice(0, 500));
      return res.status(502).json({ ok: false, error: 'Não foi possível enviar agora.' });
    }
    return res.status(200).json({ ok: true });
  } catch (erro) {
    console.error('Falha ao chamar o Resend:', erro && erro.message);
    return res.status(502).json({ ok: false, error: 'Não foi possível enviar agora.' });
  }
};
