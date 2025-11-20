require('dotenv').config();
const express = require('express');
const { chromium } = require('playwright');
const { createClient } = require('@supabase/supabase-js');
const cors = require('cors');

const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(cors());

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

app.post('/screenshot', async (req, res) => {
  const { html, leadId } = req.body;
  if (!html || !leadId) return res.status(400).json({ error: 'Dados incompletos' });

  let browser = null;
  try {
    console.log(`📸 Gerando: ${leadId}`);
    browser = await chromium.launch({ args: ['--no-sandbox'] });
    const page = await browser.newPage();
    
    // Configura Tela HD (16:9)
    await page.setViewportSize({ width: 1280, height: 720 });
    
    // Carrega o HTML e espera a rede ficar ociosa (imagens carregadas)
    await page.setContent(html, { waitUntil: 'networkidle', timeout: 20000 });
    
    // Tira o print
    const buffer = await page.screenshot({ type: 'jpeg', quality: 85 });
    
    // Salva no Supabase
    const fileName = `${leadId}_${Date.now()}.jpg`;
    const { error } = await supabase.storage.from('website-previews').upload(fileName, buffer, { contentType: 'image/jpeg', upsert: true });
    
    if (error) throw error;
    
    const { data } = supabase.storage.from('website-previews').getPublicUrl(fileName);
    
    res.json({ success: true, imageUrl: data.publicUrl });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  } finally {
    if (browser) await browser.close();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Rodando na porta ${PORT}`));