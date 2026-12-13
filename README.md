# Astra em Interlagos

[English version](README.en.md)

Criei este projeto por diversão, para testar as capacidades do **GPT Astra 6.3+**. É um simulador de volta rápida em Three.js que coloca você ao volante de um **Chevrolet Astra Advantage 2.0 2009**, hatch de cinco portas com tração dianteira, no **Autódromo de Interlagos**, em São Paulo.

## Capturas do jogo

![Astra na reta dos boxes de Interlagos, visto pela câmera externa](docs/screenshots/interlagos.jpg)

| Cockpit | Inspeção do Astra |
| --- | --- |
| ![Visão do piloto com volante, instrumentos e retrovisor](docs/screenshots/cockpit.jpg) | ![Close da frente do Astra com os vincos do capô e o para-choque](docs/screenshots/astra.jpg) |

## Como jogar

Abra [Astra-Interlagos.html](dist/Astra-Interlagos.html) em um navegador com WebGL 2. Todos os recursos do jogo estão incluídos no HTML, que funciona offline. Se o arquivo ainda não existir, gere-o com `npm run build`.

Acelere para iniciar o cronômetro. O circuito tem **4.309 metros** e a cronometragem registra três setores por volta. Sair dos limites da pista ou reposicionar o carro invalida a volta em andamento. Quando o navegador permite armazenamento local, o jogo guarda a melhor volta válida e seu **fantasma**, que reproduz a trajetória gravada para você comparar suas voltas seguintes. O traçado ideal pode ser ligado separadamente.

| Tecla | Ação |
| --- | --- |
| W / A / S / D ou setas | Acelerar, virar e frear. Mantenha o freio com o carro parado para engatar a ré |
| Espaço | Freio de mão |
| Q / E | Reduzir ou subir marcha no modo manual |
| C / V | Alternar câmera ou segurar para olhar para trás |
| R | Reposicionar o carro na pista |
| H | Alternar entre apagado, luzes de posição, farol baixo e farol alto |
| Z / X / B / N | Seta esquerda, seta direita, pisca-alerta e neblina |
| L / M / F | Alternar traçado ideal, som e tela cheia |
| Esc / P | Abrir a pausa, com ajustes, controles e tempos da sessão |

Há quatro câmeras de pilotagem, incluindo cockpit, capô e duas distâncias externas. Em telas sensíveis ao toque, os botões na tela controlam a direção, os pedais e o freio de mão. O jogo também aceita controles compatíveis com a Gamepad API do navegador.

## O Astra e a pista

- **Carroceria.** O modelo foi construído em Three.js a partir de perfis em metros. O capô tem vincos e bordas arredondadas modelados, o para-choque dianteiro tem entradas de ar com aletas e o traseiro tem um rebaixo para a placa. Os faróis incluem projetores e refletores, e os prismas das lanternas usam texturas procedurais.
- **Inspeção 360°.** Em **Esc → Ver Astra em 360°**, arraste para girar e use a roda do mouse ou dois dedos para aproximar. Há vistas dedicadas ao capô, para-choque, farol e lanterna, seis pinturas e controles para testar as luzes com o carro parado.
- **Pilotagem.** A física avança em passos fixos de 1/120 s. O modelo simula tração dianteira, aderência e derrapagem dos pneus, frenagem e câmbio automático ou manual. A câmera do cockpit exibe instrumentos animados e um retrovisor que renderiza a pista atrás do carro.
- **Interlagos.** O traçado usa dados geográficos como base, com zebras, áreas de escape, boxes e arquibancadas construídos para o jogo. A carroceria, o relevo da pista e o comportamento dos pneus são aproximações.
- **Renderização.** A pintura usa materiais físicos e reflexos do cenário. O carro e a pista agrupam geometrias para reduzir chamadas de desenho. A qualidade adaptável ajusta a resolução de acordo com o desempenho, com modos leve e alto disponíveis no menu.

## Desenvolvimento

Com o Node.js instalado, rode os comandos abaixo.

```sh
npm ci
npm run dev
```

O servidor local usa `http://127.0.0.1:5173` por padrão. O Three.js renderiza a cena em WebGL 2 e o esbuild gera o pacote. Execute `npm run build` para gerar o HTML offline em `dist/`.

- `npm test` simula duas voltas, confere setores e fantasma e verifica a geometria do capô e do rebaixo da placa.
- `npx playwright install chromium --only-shell` instala o Chromium para o teste de interface. Após o build, rode `node tests/browser.mjs` para verificar o cockpit e a inspeção por toque. As variáveis `CHROMIUM_PATH` e `CAPTURES` permitem indicar um executável local e uma pasta de capturas.

## Referências e licenças

O código original do projeto é distribuído sob a [licença MIT](LICENSE). Os recursos de terceiros seguem suas respectivas licenças.

- Referências do modelo e das luzes. [Fotos do Astra 2009](https://planetcars.com.br/astra-advantage-2009-impressiona-com-4-mil-km-rodados/), [manual Chevrolet](https://www.chevrolet.com.br/content/dam/chevrolet/south-america/brazil/portuguese/index/services/owner-manuals/05-pdf/astra/manual-astra-2009.pdf#page=103).
- Base geográfica de Tomislav Bacinger e dados oficiais do autódromo. [Traçado](https://github.com/bacinger/f1-circuits/blob/master/circuits/br-1940.geojson), [Prefeitura de São Paulo](https://prefeitura.sp.gov.br/web/autodromodeinterlagos/pistaoficial).
- Recursos CC0 da Poly Haven. [Asfalto](https://polyhaven.com/a/asphalt_track), [grama](https://polyhaven.com/a/grass_ground), [céu](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky).
- Licenças do Three.js, das fontes Barlow e Inter e dos dados de traçado. [Pasta de licenças](licenses/).
