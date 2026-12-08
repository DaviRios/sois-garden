# Soi's Garden

Landing page do **Soi's Garden**, um empreendimento residencial **fictício** no bairro Jardim Aurora, na cidade (também fictícia) de Vale Sereno. Nomes, endereço, números e lugares do mapa são inventados para esta demonstração.

## O que tem na página

- **Herói** com foto em tela cheia, entrada por máscara, título animado e contadores.
- **Storytelling com rolagem**: quatro capítulos (semente, raiz, folha, flor), cada um com uma foto que abre por máscara, e um ramo que cresce com a leitura.
- **Prédio em 3D** (Three.js): maquete da torre com materiais realistas (vidro com reflexo, concreto, madeira, guarda-corpo de vidro), varandas jardim, rooftop e as 40 árvores preservadas. Gira com o mouse, com o toque horizontal ou com as setas do teclado.
- **Estudo solar**: um controle de horário e de estação move o sol de verdade (latitude do bairro fictício). Um disco de sol e um feixe de luz mostram de onde vem a luz; a luz e as sombras da maquete, com contraste alto, o céu da varanda e a mancha de sol na sala mudam juntos. Há os botões "Agora" e "Animar o dia".
- **Plantas** das duas tipologias, com abas acessíveis e cômodos destacados ao passar o mouse ou o foco.
- **Vista da varanda** e **vista do interior** em fotos, com a luz ligada ao estudo solar (céu, hora dourada, noite e luminária), parallax e pontos clicáveis nos acabamentos.
- **Explorar por andar**: foto real de uma torre de 10 andares com cada andar clicável. Passar o mouse ou tocar num andar mostra os apartamentos (final 01 Garden Duo, final 02 Garden Trio) com área, dormitórios, preço e situação (fictícios).
- **Planta 3D em corte** (Three.js): o Garden Duo abre como maquete sem teto, que gira arrastando. Passar o mouse num ambiente o destaca e clicar entra nele em primeira pessoa, com colisão, W A S D ou setas, botões na tela e tela cheia. A vista pelas janelas é uma foto real do parque, o sol segue o estudo solar e à noite as luminárias acendem. O Garden Trio leva à planta baixa.
  Móveis, vasos, luminárias e quadro são modelos 3D reais, e pisos, paredes, tecidos e bancadas usam texturas fotográficas, todos da [Poly Haven](https://polyhaven.com) (licença CC0), servidos pelo próprio site em `public/tour`. Há oclusão de ambiente e sombras suaves nas telas maiores.
- **Decoração**: três estilos prontos (Natural, Urbano e Tropical) e trocas de piso, cor das paredes e tecidos, aplicadas na hora na planta 3D e no passeio.
- **Mapa do bairro** com mercado, farmácia, hospital, conveniência, shopping e parques, filtros por categoria e tempo de caminhada.
- **Formulário de interesse** com validação e máscara de telefone (demonstração: nada é enviado).

## Fotos

As fotos são ilustrativas, servidas pela CDN do Unsplash (licença Unsplash, uso gratuito) com tamanhos responsivos (`srcset`). O catálogo fica em `src/lib/photos.ts` e os créditos aparecem no rodapé. Nenhuma foto mostra o empreendimento, que é fictício. Para trocar por renders oficiais, basta mudar as entradas do catálogo.

## Paleta

| Nome   | Cor       |
| ------ | --------- |
| Forest | `#315C49` |
| Sage   | `#92B5A0` |
| Cream  | `#F2EEE5` |
| Sand   | `#D9A77C` |
| Dark   | `#25332D` |

## Animação e acessibilidade

- GSAP + ScrollTrigger para as animações de rolagem e Lenis para a rolagem suave.
- Entrada do herói em camadas, títulos de seção que entram palavra por palavra, figuras reveladas por máscara (`clip-path`), parallax em camadas na varanda, botões de chamada magnéticos (só com mouse) e um ramo que cresce no cabeçalho como barra de progresso, no lugar das pegadas de patinhas do briefing original.
- Sem sequestro de rolagem: nada é fixado com `pin`, os trechos "grudados" usam `position: sticky`, a roda do mouse não dá zoom na maquete e o arraste vertical no celular continua rolando a página.
- O botão "Agendar visita" fica sempre visível no cabeçalho.
- `prefers-reduced-motion`: sem Lenis, sem parallax e sem animações de entrada; o conteúdo aparece completo. A maquete não gira sozinha.
- Toda animação e todo listener são criados dentro de `gsap.matchMedia()` ou com função de limpeza, e são desfeitos no `pagehide`.
- A maquete 3D é baixada quando a seção se aproxima da tela, a planta 3D só monta quando alguém abre um apartamento, e ambas só renderizam enquanto estão visíveis. No passeio, o teclado só move a câmera quando a imagem está em foco, e a troca de cômodo não tem transição com movimento reduzido.
- A maquete 3D só é baixada quando a seção se aproxima da tela e só renderiza enquanto está visível.

## Como rodar

Requer Node 22.12 ou mais novo e pnpm.

```bash
pnpm install
pnpm dev        # http://localhost:4321
pnpm test       # testes unitários (Vitest)
pnpm typecheck  # checagem de tipos
pnpm build      # gera o site estático em dist/
```

## Estrutura

```
src/
  lib/          lógica pura e testada (sol, mapa, plantas, formulário, fotos, unidades, passeio e decoração)
  scripts/      código do navegador (animações, maquete 3D, interações)
  components/   seções da página em Astro
  layouts/      layout base
  styles/       estilos globais e paleta
tests/          testes unitários
```

## Integração contínua

O GitHub Actions roda testes, checagem de tipos e build a cada push na `main` e em pull requests (`.github/workflows/ci.yml`).
