// Área: carregamento, topo, barra lateral, paleta de comandos e rodapé.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { abrirEditor, definirConteudo, focarEditor } = require('./utilidades');

test.describe('Geral', () => {
    test('carrega sem erros e mostra a interface principal', async ({ page }) => {
        const erros = await abrirEditor(page);
        await expect(page).toHaveTitle(/Editor Portable/);
        await expect(page.locator('#topo')).toBeVisible();
        await expect(page.locator('#trilho')).toBeVisible();
        await expect(page.locator('.aba')).toHaveCount(1);
        await expect(page.locator('#estado')).toHaveText('Pronto');
        await expect(page.locator('#falha')).toBeHidden();
        expect(erros).toEqual([]);
    });

    test('barra lateral alterna entre documentos, JSON e atalhos', async ({ page }) => {
        await abrirEditor(page);

        await page.locator('#trilho-json').click();
        await expect(page.locator('#formatador-json')).toBeVisible();
        await expect(page.locator('#area-documentos')).toBeHidden();
        await expect(page.locator('#trilho-json')).toHaveClass(/ativo/);
        await expect(page).toHaveTitle(/Formatador JSON/);

        await page.locator('#trilho-atalhos').click();
        await expect(page.locator('#atalhos-markdown')).toBeVisible();
        await expect(page.locator('#formatador-json')).toBeHidden();
        await expect(page.locator('#trilho-atalhos')).toHaveClass(/ativo/);

        await page.locator('#voltar-editor-markdown').click();
        await expect(page.locator('#area-documentos')).toBeVisible();
        await expect(page.locator('#trilho-documentos')).toHaveClass(/ativo/);
    });

    test('Ctrl+Alt+J abre o formatador JSON', async ({ page }) => {
        await abrirEditor(page);
        await focarEditor(page);
        await page.keyboard.press('Control+Alt+J');
        await expect(page.locator('#formatador-json')).toBeVisible();
    });

    test('botão de busca abre a paleta de comandos', async ({ page }) => {
        await abrirEditor(page);
        await page.locator('#abrir-paleta').click();
        await expect(page.locator('.quick-input-widget')).toBeVisible();
        await page.keyboard.type('formatador');
        await expect(page.locator('.quick-input-list')).toContainText('Abrir formatador JSON');
    });

    test('rodapé mostra caracteres, cursor, linguagem e quebra de linha', async ({ page }) => {
        await abrirEditor(page);
        await definirConteudo(page, 'abc');
        await expect(page.locator('#status-caracteres')).toHaveText('3 caracteres');
        await expect(page.locator('#status-eol')).toHaveText(/LF|CRLF/);
        await focarEditor(page);
        await expect(page.locator('#status-cursor')).toHaveText(/Ln \d+, Col \d+/);
        await page.locator('#linguagem').selectOption('markdown');
        await expect(page.locator('#linguagem')).toHaveValue('markdown');
    });

    test('rodapé esconde dados do documento no formatador JSON', async ({ page }) => {
        await abrirEditor(page);
        await page.locator('#trilho-json').click();
        await expect(page.locator('#linguagem')).toBeHidden();
        await expect(page.locator('#status-cursor')).toBeHidden();
        await expect(page.locator('#versao-editor')).toBeVisible();
    });

    // O número no rodapé tem de ser o da versão mais recente do CHANGELOG.md.
    test('rodapé mostra a versão mais recente do CHANGELOG', async ({ page }) => {
        const changelog = fs.readFileSync(path.resolve(__dirname, '..', 'CHANGELOG.md'), 'utf8');
        const versao = changelog.match(/^## (\d+\.\d+\.\d+) /m)[1];
        await abrirEditor(page);
        await expect(page.locator('#versao-editor')).toHaveText(`v${versao}`);
    });

    // As bibliotecas vêm de public/vendor/, sem CDN; nenhuma pode exigir servidor (import() de módulo, por exemplo).
    test('abre direto do disco (file://), com o Monaco e o modo Visual, sem pedir nada à internet', async ({ page }) => {
        const externos = [];
        page.on('request', (pedido) => {
            if (/^https?:/.test(pedido.url())) {
                externos.push(pedido.url());
            }
        });
        await page.goto(pathToFileURL(path.resolve(__dirname, '..', 'public', 'index.html')).href);
        await page.waitForFunction(() => window.editor && window.monaco, null, { timeout: 30000 });
        await page.locator('#linguagem').selectOption('markdown');
        await definirConteudo(page, '# Do disco');
        await page.locator('[data-modo="visual"]').click();
        await expect(page.locator('#editor-visual .ProseMirror h1')).toHaveText('Do disco', { timeout: 30000 });
        expect(externos).toEqual([]);
    });
});

// A linha do cursor fica no meio da área de texto ao digitar ou usar o teclado, e parada nos cliques.
test.describe('Máquina de escrever', () => {
    const linhas = Array.from({ length: 200 }, (_, indice) => `linha ${indice + 1}`).join('\n');

    // Distância, em pixels, entre a linha do cursor e o meio do editor (positivo = abaixo do meio).
    const desvio = (page) => page.evaluate(() => {
        const posicao = window.editor.getScrolledVisiblePosition(window.editor.getPosition());
        return posicao.top + posicao.height / 2 - window.editor.getLayoutInfo().height / 2;
    });
    const noMeio = (page) => expect.poll(async () => Math.abs(await desvio(page))).toBeLessThan(20);

    async function preparar(page, linha) {
        await abrirEditor(page);
        await page.evaluate(([texto, numero]) => {
            window.editor.setValue(texto);
            window.editor.setPosition({ lineNumber: numero, column: 1 });
            window.editor.revealLineInCenter(numero);
            window.editor.focus();
        }, [linhas, linha]);
    }

    test('digitar e usar Enter mantém a linha no meio, inclusive no fim do documento', async ({ page }) => {
        await preparar(page, 200);
        await page.keyboard.press('Control+End');
        await noMeio(page);
        for (let indice = 0; indice < 5; indice += 1) {
            await page.keyboard.press('Enter');
            await page.keyboard.type('texto novo');
            await noMeio(page);
        }
    });

    test('setas e Page Down mantêm a linha no meio', async ({ page }) => {
        await preparar(page, 80);
        for (const tecla of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp']) {
            await page.keyboard.press(tecla);
            await noMeio(page);
        }
    });

    test('linha longa quebrada em várias: a parte onde se digita fica no meio', async ({ page }) => {
        await preparar(page, 100);
        await page.evaluate(() => window.editor.executeEdits('teste', [{ range: new window.monaco.Range(100, 1, 100, 1), text: 'palavra '.repeat(300) }]));
        await page.keyboard.press('End');
        await page.keyboard.type('x');
        await noMeio(page);
    });

    test('no começo do documento o texto não rola', async ({ page }) => {
        await preparar(page, 1);
        await page.keyboard.press('Control+Home');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.type('x');
        expect(await page.evaluate(() => window.editor.getScrollTop())).toBe(0);
    });

    test('clicar não rola o texto; digitar em seguida centraliza', async ({ page }) => {
        await preparar(page, 100);
        const antes = await page.evaluate(() => window.editor.getScrollTop());
        const caixa = await page.locator('#container').boundingBox();
        await page.mouse.click(caixa.x + 200, caixa.y + caixa.height * 0.85);
        await page.waitForTimeout(200);
        expect(await page.evaluate(() => window.editor.getScrollTop())).toBe(antes);
        expect(await desvio(page)).toBeGreaterThan(100);
        await page.keyboard.type('x');
        await noMeio(page);
    });
});
