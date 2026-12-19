# Requisitos — BluPrint

App de gestão de obra. Engenheiros e assistentes de engenharia mapeiam pendências da obra com **pins sobre plantas**, organizados por unidade e por disciplina, e exportam relatórios para os obreiros executarem.

**Legenda de prioridade (MoSCoW)**
**M** = Must (obrigatório no MVP) · **S** = Should (importante) · **C** = Could (desejável)

**Numeração:** o primeiro dígito do ID indica o módulo (RF-1xx = módulo 1, RF-2xx = módulo 2…). Novos requisitos entram no bloco do seu módulo, sem renumerar os existentes.

Base: meetings de definição do projeto (Luca Mandelli + João Pedro Proença Nicola) e app de referência do Gui. Última atualização: 17/12/2026, foto de perfil (RF-146 nova), excluir a própria conta (RF-148 nova, RF-505 e RNF-14 ajustadas), trocar a senha de dentro da conta (RF-147 nova), entrar pelo convite (RF-130 reescrita), Adicionar pessoas (RF-128 reescrita, RF-129 ajustada à busca, RF-138 removida, RF-143 nova), convite por e-mail (RF-126, RF-127, RF-129, RF-133 e RF-139 reescritas) e Esqueci minha senha (RF-144); 16/12/2026, equipe da obra (RF-136 reescrita, RF-137 removida) e empresas executoras (RF-301, RF-302, RF-305); 14/12/2026, RF-206, textos de ajuda dos passos 1 e 2, de Adicionar andares e de Tipologias, Disciplinas e Prévia de Montar.

---

## Personas

| Persona | Quem é | Escopo |
| --- | --- | --- |
| **Super admin** | Equipe BluPrint | Toda a plataforma, só metadados |
| **Admin da construtora** (gerente geral) | Cliente pagante, ex.: Melnick | Todas as obras da sua organização |
| **Gerente de obra** | Engenheira responsável pela obra | Só as obras em que foi vinculado |
| **Assistente de obra** | Assistente de engenharia (o Gui) | Só as obras em que foi vinculado |
| **Obreiro** | Quem executa o serviço | Sem conta — recebe relatório em PDF |

## Paleta

Duas paletas independentes, em objetos diferentes: **status pinta a célula da unidade** no dashboard, **disciplina pinta o pin** sobre a planta.

**Status da unidade**

| Status | Cor |
| --- | --- |
| Em checklist | sem preenchimento, contorno `#CBD5E1` |
| Liberado para execução | laranja `#F97316` |
| Em execução | vermelho `#EF4444` |
| Liberado para reconferência | roxo `#8B5CF6` |
| Concluída | verde `#22C55E` |

**Disciplina**

| Disciplina | Cor |
| --- | --- |
| Geral | sem cor de pin — cada pin usa a cor da sua própria disciplina |
| Hidráulica | azul `#2563EB` |
| Elétrica | âmbar `#D97706` |
| Extras | escolhidas na criação, bloqueando azul, âmbar e cinza |

Cinza não pode ser cor de disciplina.

---

## 1. Contas, licenciamento e papéis

> **Princípio:** a licença é da **organização**, nunca da pessoa. A conta de usuário é neutra — o papel não vive no usuário, vive nos vínculos: um com a organização (papel padrão) e um com cada obra (papel efetivo).

### 1.1 Super admin e licenciamento

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-101 | Persona **super admin**, restrita à equipe BluPrint, em área separada da aplicação do cliente | M |
| RF-102 | Cadastro da **organização** feito manualmente pelo super admin, após contato comercial e pagamento — não há cadastro self-service | M |
| RF-103 | Super admin registra as **licenças** vendidas à organização; cada licença é uma quantidade de **unidades**. As unidades contratadas da organização são a soma das licenças | M |
| RF-104 | Painel do super admin lista as organizações, as unidades contratadas, reservadas e usadas de cada uma, e as obras criadas | M |
| RF-105 | Super admin **não acessa o conteúdo interno das obras** (plantas, pins, fotos, relatórios, dados de unidade) — apenas metadados, por LGPD | M |
| RF-106 | Ao cadastrar a organização, o sistema dispara o convite de acesso do primeiro **admin da construtora** | M |
| RF-107 | Super admin adiciona licenças (mais unidades) a uma organização já cadastrada | S |
| RF-108 | Liberação automática das unidades após o pagamento, sem passar pelo super admin | C |

### 1.2 Organização e admin da construtora

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-110 | A licença pertence à **organização**, não ao usuário: a saída de um funcionário não afeta a obra nem a licença | M |
| RF-111 | **Admin da construtora** (o "gerente geral") é o papel de topo da organização e enxerga as unidades e todas as obras dela | M |
| RF-112 | Admin **cria a obra** reservando para ela parte das unidades livres; a obra nasce em branco | M |
| RF-113 | Pessoas da organização, só para o admin: a **lista** traz todos, por nome e sem paginar, com o papel padrão e as obras de cada um, entregues incluídas; a **página da pessoa** traz as obras dela por nome, com o papel em cada uma e o status da obra | M |
| RF-114 | Admin acessa o dashboard geral e o dashboard por unidade de qualquer obra da organização | M |
| RF-115 | Admin exporta qualquer relatório, em qualquer escopo, de qualquer obra da organização | M |
| RF-116 | Admin **cria e lê pins** em qualquer obra ativa da construtora, sem precisar de vínculo com a obra. Também lê pins de obras entregues e exporta relatórios. Não altera o status de unidade | M |
| RF-117 | O admin **torna admin** quem já está na construtora; a organização pode ter mais de um admin. Os vínculos da pessoa com obras se encerram, porque o admin enxerga todas | S |
| RF-118 | O admin vê as unidades livres na lista de obras e a reserva de cada obra lado a lado, onde pode ajustá-las | M |

### 1.3 Papéis, vínculos e convites

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-120 | A conta de usuário é única e **sem papel global** | M |
| RF-121 | Dois vínculos por pessoa: **usuário↔organização** (guarda o papel padrão) e **usuário↔obra** (guarda o papel efetivo) | M |
| RF-122 | Toda verificação de permissão lê o **papel efetivo do vínculo com a obra**. O papel padrão nunca é usado para autorizar nada | M |
| RF-123 | O **papel padrão** tem duas funções, ambas de interface: gravar o papel de quem é convidado pelo painel geral (onde ainda não há obra) e pré-preencher a seleção ao adicionar a pessoa numa obra | M |
| RF-124 | A mesma pessoa pode ter papéis diferentes em obras diferentes. Alterar o papel padrão **não altera** os vínculos já existentes com obras | M |
| RF-125 | Login por e-mail, sem exigência de domínio corporativo | M |
| RF-126 | O **admin da construtora** convida admins, gerentes de obra e assistentes. Gerente convida apenas assistentes, para as obras que gerencia. Assistente não convida ninguém | M |
| RF-127 | Convite **em lote**: até 30 e-mails por envio (colar vários de uma vez). Só o admin envia convite sem obra, o convite geral, pelo Adicionar pessoas em Pessoas ou na Equipe; o gerente sempre convida para pelo menos uma obra que gerencia | M |
| RF-128 | **Adicionar pessoas** acha quem já é da construtora **pela busca por nome**, a partir de 2 letras e sem diferenciar acento nem maiúscula, ou pelo e-mail exato, e nunca mostra gente de outra construtora. Põe várias pessoas em várias obras de uma vez, cada pessoa com um papel para todas as obras; quem já é da construtora entra direto, sem e-mail, e quem já está na obra fica com o papel que tem. O admin marca qualquer obra em andamento; o gerente marca só as obras em que é gerente e só põe assistente | M |
| RF-129 | Se a pessoa não aparece na busca do Adicionar pessoas, o convite é feito por e-mail ali mesmo — ela sai vinculada à organização **e** já vinculada àquela obra. Um convite leva várias obras, cada uma com o seu papel: um novo convite para um e-mail com convite pendente junta as obras nele, e a pessoa recebe um e-mail só, com todas | M |
| RF-130 | Convidado **sem conta** cria a conta pelo link do convite, e **criar a conta aceita o convite**: sem modal de aceite e sem passo de confirmação de e-mail, porque abrir o link prova o e-mail. A conta nasce com o e-mail confirmado | M |
| RF-131 | Convidado **com conta** vê o convite pendente e aceita ou recusa dentro da plataforma | M |
| RF-132 | Ao aceitar, o vínculo é criado com o papel definido no convite | M |
| RF-133 | Convite **expira em 7 dias** e usa **token de uso único**, invalidado após aceite, recusa ou expiração. O convite cujo e-mail não saiu fica **Não enviado**, com Reenviar. Reenviar troca o link, o anterior para de funcionar, e o prazo volta a 7 dias | M |
| RF-134 | Tela inicial lista as obras do usuário com o papel dele em cada uma; gerente e assistente só enxergam as obras a que foram vinculados | M |
| RF-135 | Obreiro **não** tem conta nem acesso à plataforma — recebe apenas o relatório em PDF | M |
| RF-136 | Gestão de pessoas, em seis ações: **reenviar** e **cancelar** convite pendente (admin em Pessoas ou na Equipe, gerente na Equipe; cancelar oferece Desfazer); **tirar alguém de uma obra** (o admin tira qualquer pessoa, o gerente tira só assistentes); **trocar o papel numa obra**, entre gerente e assistente (admin); **trocar o papel padrão** e **remover alguém da organização** (admin). Ninguém sai de uma obra por conta própria: quem tira é o admin ou o gerente | S |
| RF-139 | A pessoa pertence a **uma única organização** e só é vinculada a obras dela. O convite para quem já é de outra organização é criado e fica pendente, e quem convida só vê Pendente, mas quem abre esse link com a conta do convite só pode ir às próprias obras. Uma sessão de outro e-mail precisa sair para reabrir o convite. Para mudar de construtora, a atual remove a pessoa (RF-136) e a nova a convida, com a mesma conta | M |
| RF-140 | Cada obra da lista mostra nome, status, pendências abertas e última atividade, mais o papel da pessoa quando ele varia entre as obras (gerente e assistente; o admin tem o mesmo papel em todas) | M |
| RF-141 | A lista de obras tem busca pelo nome (sem diferenciar acento nem maiúscula), filtro de status (padrão: em andamento) e paginação; busca, filtros, ordenação e página ficam no endereço, e um link compartilhado reabre a mesma visão | M |
| RF-142 | Na lista de obras, o admin filtra por gerente (quem é gerente de obra em pelo menos uma obra), e todos ordenam por mais recentes, nome, atividade recente ou mais pendências abertas | S |
| RF-143 | Quem é adicionado a uma obra pelo Adicionar pessoas vê a **obra nova primeiro** na lista de obras, na ordem padrão, com o selo **Nova** até abrir a obra. Um **aviso só**, acima da lista, junta as obras novas ainda não abertas e diz quem adicionou. Fechar o aviso não tira o selo, e uma obra adicionada depois faz o aviso voltar só com ela | M |
| RF-144 | **Esqueci minha senha** manda por e-mail um link que vale **1 hora** e serve uma vez, com a **mesma resposta para qualquer e-mail**, exista conta ou não. Salvar a senha nova encerra as sessões da conta em até 5 minutos e não entra na conta: a pessoa entra de novo pela tela Entrar, com a senha nova | M |
| RF-145 | Em **Meu perfil** a pessoa muda o **próprio nome**, de 3 a 120 caracteres (a mesma regra do cadastro pelo convite), e vê o e-mail travado. Só a própria pessoa muda o nome, e ninguém abre o perfil de outra pessoa. O nome novo vale também nos pins e comentários que já existem, e aparece neste aparelho logo depois de salvar e nos outros em até 5 minutos | S |
| RF-146 | A pessoa **põe, ajusta, troca e remove a própria foto** em Meu perfil, e a foto é salva junto com o nome, no mesmo Salvar. O app reduz a foto no aparelho para um **quadrado de 512 px**, e a pessoa nunca vê limite de tamanho. A foto aparece em **todo círculo de pessoa** (topo, equipe, Pessoas, convites e pins); sem foto, ficam as **iniciais**. Trocar ou remover a foto, e excluir a conta (RF-148), apagam o arquivo antigo | S |
| RF-147 | A pessoa troca a própria senha informando a **senha atual**, e a senha nova segue a regra de senha. Salvar tira da conta **todos os outros aparelhos**, em até 5 minutos, e este aparelho segue dentro | S |
| RF-148 | A pessoa **exclui a própria conta** informando a senha, e a exclusão vale **na hora**, sem prazo para desfazer. Some: nome, e-mail, senha, foto, sessões, os vínculos com a construtora e as obras e os convites que a pessoa mandou e ainda esperavam. Fica: pins, comentários, plantas e relatórios, com o autor **"Ex-integrante"**. O **único admin** da construtora não exclui a conta antes de tornar outra pessoa admin (RF-117); o super admin não usa essa exclusão. A senha errada 5 vezes em 1 minuto bloqueia novas tentativas até a janela passar | M |

No link do convite (RF-131), o e-mail vem preenchido e travado. Depois de entrar, quem já tem conta pode aceitar ou recusar. Aceitar abre a lista de obras com um aviso de entrada na construtora; recusar volta à lista sem esse aviso.

## 2. Configuração da obra

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-201 | Obra criada pelo admin, com nome e reserva de unidades definidos por ele (ex.: "Projeto Casa Moinhos", 400 unidades) | M |
| RF-202 | Cadastro da hierarquia física: **torres → andares → unidades → cômodos**, incluindo áreas comuns | M |
| RF-203 | Definição da nomenclatura/numeração de andares e unidades (901, 901A, etc.). Na fachada, o nome da unidade aparece inteiro: quando as unidades de um andar não cabem na largura, o andar quebra em linhas iguais, com a mesma quantidade de colunas em todos os andares da torre, e as áreas comuns do andar ficam numa linha própria abaixo das unidades | M |
| RF-204 | Cadastro dos **cômodos** de cada unidade e área comum (lavabo, cozinha, sacada…), usados como "local" do pin. O campo sugere os cômodos mais comuns e os já usados na obra, e nada entra sem a pessoa confirmar. O nome não se repete na mesma tipologia nem no mesmo local, ignorando maiúsculas, acentos e espaços repetidos | M |
| RF-205 | **Todos os vinculados à obra** — admin, gerentes e assistentes — podem criar e alterar a estrutura enquanto a obra estiver em andamento. A estrutura é editável de ponta a ponta, para corrigir erro ou completar o que faltou | M |
| RF-206 | Geração automática da estrutura por **faixas de andares**: cada torre tem faixas com primeiro andar, último andar e finais, e os finais são o intervalo do menor ao maior informado (01, 03 gera 01, 02 e 03). Andar numerado só existe dentro de uma faixa; uma faixa pode ser de andares sem unidades. Uma prévia mostra cada local e quanto da reserva a estrutura usa antes de criar. Tocar num local da prévia abre a conferência, só de leitura, com o caminho, a tipologia, os cômodos, as disciplinas e o uso da reserva daquele local. O que foi montado fica guardado no navegador até criar ou descartar, e uma falha de envio nunca cria a estrutura duas vezes. O mesmo assistente acrescenta andares a uma torre, em qualquer número que ela ainda não tem. A área comum de um andar só escolhe o andar numa lista dos andares da torre, com o Térreo e os subsolos. Cada torre pode ter subsolos abaixo do Térreo; o subsolo nasce vazio, e a área comum dele entra como a de um andar só. Uma área comum de torre nasce só nas torres escolhidas; com Todas as torres, também na torre criada depois no mesmo rascunho. Ajuste manual depois. Nos passos Torres e andares, Áreas comuns e Novos andares, cada seção mostra uma linha de ajuda à vista, e o resto da explicação fica no ícone de ajuda ao lado do título do passo. Em Montar, os passos Tipologias, Disciplinas e a Prévia seguem a mesma regra: a explicação fica no ícone ao lado do título, e a linha à vista só aparece onde o passo a tem. A prévia segue a mesma quebra em linhas iguais da fachada, sem rolagem lateral, e a caixa da prévia cresce até o fim do painel em telas altas | S |
| RF-207 | **Tipologia**: definir os cômodos uma vez e aplicar às unidades iguais, por final e faixa de andares, e às áreas comuns iguais. São dois catálogos, um de unidade e um de área comum, com nome único na obra entre os dois; unidade não usa tipologia de área comum, nem o contrário. Mudar a tipologia muda todos os locais dela; cada local pode ter cômodos a mais ou a menos. O nome único ignora maiúsculas, acentos e espaços repetidos. Uma tipologia pode ser **copiada** com outro nome, no mesmo catálogo: a cópia leva os cômodos e depois muda separada da original. Quem salva uma tipologia que outra pessoa mudou nesse meio-tempo é avisado antes de gravar por cima | S |
| RF-208 | Duplicar/clonar andar ou unidade já configurada | C |
| RF-209 | Unidade, andar, torre ou área comum **sem conteúdo** (nenhum pin, nenhuma planta e nenhum dado de unidade preenchido, nela ou abaixo dela) pode ser excluída direto, por qualquer vinculado à obra e sem cerimônia — é o caso do erro de cadastro | M |
| RF-210 | Item **com conteúdo** nunca é excluído: é **arquivado**. Sai do mapa de unidades, das contagens e dos relatórios, e passa a viver numa lista de arquivados na configuração da obra | M |
| RF-211 | Arquivar um andar ou uma torre arquiva a subárvore inteira; restaurar devolve tudo como estava, com pins, fotos e plantas intactos | M |
| RF-212 | O item arquivado registra quem arquivou e quando; a restauração é feita por gerente de obra ou admin | M |
| RF-213 | Cômodo em uso por algum pin não pode ser excluído. Pode ser **renomeado**, e o novo nome se propaga aos pins e aos relatórios | M |
| RF-214 | Exclusão definitiva de um item arquivado, restrita a gerente de obra e admin, com confirmação que informa exatamente o que será perdido ("12 pins, 8 fotos, 2 plantas") | S |
| RF-215 | **Status da obra**: em andamento ou entregue. Gerente de obra ou admin entrega a obra depois de confirmar, num diálogo, o que acontece. A entrega é definitiva: o app não reabre a obra, e uma obra entregue por engano só é reaberta pelo suporte da BluPrint, a pedido da construtora e com registro | M |
| RF-216 | Obra **entregue** fica fechada de vez: nada nela muda. Ninguém cria, edita, conclui ou exclui pin, foto, planta, estrutura, equipe, disciplina, empresa executora ou o nome da obra. Relatórios são exportados em qualquer status | M |
| RF-217 | Gerente de obra ou admin **renomeia a obra** a qualquer momento antes da entrega, para corrigir o nome | M |
| RF-218 | Cada **unidade** e cada **área comum** criada usa uma unidade da reserva da obra; a área comum continua sem número de apartamento e sem status. Criar além do que resta é recusado por inteiro, e quem cria vê quantas restam antes. Unidade ou área comum removida sem nunca ter tido conteúdo devolve a vaga à reserva; a que já teve conteúdo, nela ou num local acima, fica usada mesmo arquivada ou excluída de vez | M |
| RF-219 | Admin ajusta a **reserva** de cada obra, nunca abaixo das unidades usadas, e a soma das reservas nunca passa das unidades contratadas; na entrega, a reserva que sobrou volta às livres | M |
| RF-220 | **Tutorial do assistente de estrutura**: na primeira vez que a pessoa chega a cada passo do assistente de "Montar estrutura" (torres, áreas, tipos, disciplinas e conferência), um capítulo curto aponta o que há na tela, em balões que se pulam. O que já foi visto fica guardado **na conta**, então outro aparelho não repete. "Pular" encerra os cinco capítulos de uma vez; um botão "Tutorial" no cabeçalho reabre o capítulo do passo atual no celular e, no computador, percorre todos os capítulos em ordem, os já vistos também, para a pessoa avançar até o ponto da dúvida (o "Entendi" final guarda só os capítulos que mostrou por inteiro). O tutorial espera diálogos, a conferência e o menu e nunca abre numa obra entregue. Se o app não consegue ler o que já foi visto, não abre sozinho; se não consegue gravar, não repete na mesma sessão | S |

## 3. Empresas executoras

> **Princípio:** a empresa é cadastrada uma vez na obra e diz quais disciplinas atende; quem cria o pin escolhe entre as que atendem a disciplina dele.

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-301 | Cadastro das **empresas executoras** que atuam na obra, na configuração do projeto (vira dropdown reutilizável). O nome é único na obra, ignorando acento, maiúscula e espaços repetidos. Gerente, assistente e admin cadastram, renomeiam, desativam e reativam | M |
| RF-302 | Cada empresa informa as **disciplinas que atende**. Nasce sem nenhuma, e a Geral não é disciplina de empresa | M |
| RF-303 | A **empresa executora do pin é opcional**. Se escolhida, precisa estar ativa na obra e atender à disciplina do pin, sem cadastro de empresa padrão por unidade | M |
| RF-305 | A empresa **desativada** sai da escolha de novos pins, e os pins dela ficam com ela; reativar a devolve à escolha. O app guarda quem desativou e quando, e nunca exclui a empresa | M |
| RF-307 | Unidade sem empresa definida aparece como "sem empresa" no dashboard, e pin sem empresa mostra Sem empresa no cartão da lista, nunca em branco silencioso | S |

## 4. Disciplinas e plantas

> **Princípio:** a planta **Geral** é o guarda-chuva — aceita pin de qualquer disciplina. As plantas de disciplina específica só aceitam os seus. E um pin nunca é perdido nem reclassificado por ter sido criado no lugar "errado".

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-401 | Três disciplinas padrão em toda obra: **Geral** (antes chamada de arquitetônica), **Hidráulica** e **Elétrica** | M |
| RF-402 | Criação de disciplinas extras (alvenaria, estrutural, pintura…) por gerente, assistente **ou** admin. Na criação o sistema pergunta **se a disciplina terá planta própria**, pede a **cor** e pergunta **onde ela vale**: em todas as unidades e áreas comuns ou só nos locais escolhidos. Criada no assistente da estrutura, pede o nome e onde ela vale, nasce com a próxima cor livre e sem planta própria, e os dois se ajustam depois na configuração. O nome não se repete na obra, ignorando maiúsculas, espaços repetidos e acentos, e não pode ser "Geral". Enquanto a configuração não trouxer o seletor de cor, a obra aceita até 10 disciplinas extras | M |
| RF-403 | O seletor de cor bloqueia azul (hidráulica), âmbar (elétrica), cinza e as cores já usadas por outras disciplinas daquela obra | M |
| RF-404 | Disciplina criada pertence à obra e fica disponível a todos os usuários dela. **Onde ela se aplica é decidido por local**: cada unidade, área comum, andar e torre tem a sua lista. Unidade e área comum nascem com as disciplinas que valem em todas as unidades e áreas comuns; andar e torre nascem só com Hidráulica e Elétrica. A disciplina criada pelo cartão Disciplinas de um local já nasce ligada nele, qualquer que seja a escolha; os outros locais seguem a regra. Geral vale sempre e não entra na lista. Disciplina com planta ou pin num local não é desligada ali; local sem disciplina específica não recebe pin novo. Em lote, a pessoa escolhe as disciplinas a ligar e a desligar e aplica a locais escolhidos, a um andar ou a uma torre; a torre inclui as áreas comuns dela, e a disciplina que o lote não cita fica como estava. O lote não muda nada se algum local perderia disciplina com planta ou pin, ou se algum local escolhido não existe mais | M |
| RF-405 | Upload da planta (imagem/PDF) **por unidade, andar ou área comum, e por disciplina**, conforme a etapa da obra avança. Aceita PNG, JPEG ou PDF, um arquivo por vez, até 50 MB. No PDF, a pessoa escolhe a página, que aparece com o título do marcador do PDF ou Sem título; a página escolhida vira PNG de até 4096 px no lado maior, no próprio aparelho, e o PDF não sai dele. Na Prévia, **Recortar** abre uma caixa com quatro cantos, começando 10% para dentro das bordas; a dica `Arraste os cantos até a unidade` some no primeiro toque. **Página inteira** (PDF) ou **Imagem inteira** desfaz o recorte. No PDF, a área recortada é desenhada de novo a partir do PDF, com até 4096 px no lado maior, e na imagem o recorte usa os próprios pixels, até 16,7 milhões de pixels (4096 × 4096 de área, o máximo que o canvas do iPhone desenha); acima disso, o recorte é reduzido na mesma proporção em todo aparelho; só a imagem final segue para os Detalhes, sem Espelhar. No iPhone ou iPad com iOS 17 ou mais antigo, e no Safari 17 ou mais antigo do Mac, o seletor aceita só imagem. Em Detalhes, o nome começa pelo título da página, ou pelo nome do arquivo e o número da página, e pode ser editado. As disciplinas são a Geral e as que têm planta própria. Uma disciplina que já tem planta no local de origem mostra Substitui e o nome atual, e a nota de que a atual vira revisão anterior, com os pins dela. Salvar diz na unidade, quando é uma, ou em quantos locais grava, sobe a imagem e então cria a planta. Uma imagem acima de 20 MB, ou sem tipo, é reduzida no aparelho antes do envio; se ainda não couber, o aviso é `Imagem muito grande. Recorte a planta.` e não oferece Tentar de novo. Outra falha avisa, mantém o preenchido e oferece Tentar de novo. Depois de salvar uma página de PDF, o aviso oferece Outra página, de volta à escolha de página do mesmo PDF; salvar uma imagem não oferece | M |
| RF-406 | Visualização da planta com zoom e arrasto, com os pins sobrepostos. No celular, o visor vai de borda a borda e mostra o nome numa pílula; com o Pin novo aberto, a pílula some e o visor perde a margem em volta da planta, para o formulário caber abaixo. No computador, o visor fica à esquerda e a lista de pins ocupa 440 px à direita. A planta e a lista mostram só os pins da planta escolhida: os pendentes por padrão, ou Todos, com o total de cada filtro; em Todos, os concluídos vêm depois, em cinza, com o selo Concluído. O cartão traz o título numa linha, depois o cômodo, a disciplina (só na planta Geral) e a empresa, e o número de fotos. Se a imagem da planta não abrir, a tela lê as plantas do local de novo e tenta mais uma vez com o link que recebeu, sem aceitar toque na planta até a imagem voltar; se falhar de novo, mostra Não foi possível abrir a imagem da planta, com Tentar de novo, que lê as plantas de novo antes de pedir a imagem | M |
| RF-407 | **Planta Geral** aceita pin de **qualquer** disciplina da obra, inclusive das que já têm planta própria. Ao criar o pin ali, o usuário **escolhe** a disciplina — não existe pin com disciplina "Geral" | M |
| RF-408 | **Planta de disciplina específica** (base ou extra) aceita **somente** pins da própria disciplina, herdada e travada no momento da criação | M |
| RF-409 | Uma disciplina pode existir **sem planta própria**; nesse caso os pins dela são criados na planta Geral. A aba Planta mostra um chip por planta atual, com o total de pendentes. A Geral e as disciplinas ligadas no local com planta própria que ainda não têm arquivo aparecem como chips tracejados que abrem **Subir planta**. Sem planta atual, a aba oferece **Subir planta**; em obra entregue nenhuma entrada de upload aparece | M |
| RF-410 | Na planta Geral cada pin aparece com a **cor da sua própria disciplina** — é a única planta que mistura disciplinas | M |
| RF-411 | Pin criado na Geral com disciplina X **continua válido, contado e reportado como X** mesmo depois que a planta de X for cadastrada. Nunca é perdido, apagado nem reclassificado | M |
| RF-412 | Cada local tem **uma planta atual por disciplina**. Subir uma planta nova para um local e disciplina que já têm planta **não apaga** a anterior: a atual vira **revisão anterior**, guardada com todos os seus pins, mas não aceita pins novos; a nova passa a ser a atual. Subir de novo, para o mesmo local e disciplina, o arquivo que a planta atual já usa não cria revisão e não conta como atividade da obra; um arquivo já usado antes por uma revisão anterior, ou por outro local, cria a planta nova normalmente. **Apagar uma planta** apaga junto os pins dela, com fotos e comentários; o arquivo da planta só sai do armazenamento quando nenhuma outra planta o usa. Apagar a planta atual faz a revisão anterior mais nova voltar a ser a atual, e o local continua contando como usado. Planta sem pin é apagada por quem escreve na obra; planta com pin, só pelo gerente de obra e pelo admin; quem não pode vê o item com cadeado. O menu na pílula da planta oferece Subir revisão (abre o Subir planta com o local e a disciplina já escolhidos), Revisão anterior (só quando ficaram pins pendentes em revisão anterior; conta esses pins e abre a lista deles, agrupada por revisão, cada pin com Mover), Renomear e Apagar, e o diálogo de Apagar conta os pins que saem com a planta. Com a mesma regra, quem pode editar a obra vê uma linha com a contagem e Ver no topo da lista de Pins, que abre a mesma lista | M |
| RF-413 | Reposicionar um pin no mesmo local, para a planta Geral ou para uma planta da disciplina do pin, atual ou revisão anterior. O pin muda de planta e de ponto; número, fotos, texto, autor e as datas de criação e de conclusão ficam. Outra disciplina ou outro local é recusado. Desfazer é mover de volta, com a planta e o ponto de antes. Na tela, Mover pede um toque na planta atual (com Cancelar) e o aviso que confirma o movimento oferece Desfazer; da lista da revisão anterior o destino é a planta atual, e do menu do pin ele é a planta Geral ou a planta da disciplina do pin, a outra das duas. Se as plantas lidas de novo não trazem mais a planta de destino, Mover termina com o aviso Este pin ou esta planta não está mais no local | S |
| RF-414 | **Andares e áreas comuns têm plantas e pins exatamente como as unidades**: upload de planta por disciplina, criação de pin sobre ela, status, relatório e contagem no dashboard | M |

## 5. Pins

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-501 | Criar pin tocando na planta atual. A posição (x, y) fica salva como fração de 0 a 1 da imagem. O servidor atribui um número sequencial por local e não o reutiliza. Quando a resposta do salvar se perde e a pessoa toca em **Tentar de novo**, o app confere o pin que o servidor guardou: igual ao da tela, avisa que o pin foi salvo; diferente, mantém o formulário com as mudanças, avisa que o pin já tinha sido salvo na versão anterior e troca o botão por **Atualizar pin N**, que grava título, descrição, cômodo, empresa e ponto pelas rotas de edição. Fotos e disciplina não mudam num pin salvo: voltam ao que foi salvo, travadas, e o aviso diz isso | M |
| RF-502 | Pin tem **título obrigatório de 1 a 60 caracteres**, **descrição opcional**, **local da planta**, **disciplina** e **uma a três fotos**. O cômodo é obrigatório quando o local tem cômodos e não se aplica a andares. A empresa é opcional (RF-303) | M |
| RF-503 | A **disciplina** é herdada e travada quando a planta é de disciplina específica (RF-408), e **escolhida pelo usuário** quando o pin é criado na planta Geral (RF-407) | M |
| RF-504 | A pessoa pode associar uma **empresa executora** ativa que atenda à disciplina do pin, sem empresa padrão por unidade (RF-303) | M |
| RF-505 | Pin fica vinculado à **conta de quem o criou** (rastreio de autoria). Se essa conta for excluída (RF-148), o pin fica, com o autor "Ex-integrante" | M |
| RF-506 | Status do pin: pendente / concluído, com distinção visual (concluído fica branco, com visto e contorno na cor da disciplina) | M |
| RF-507 | Alterar o status do pin pela planta ou pela tela da unidade | M |
| RF-508 | **Editar** um pin (título, descrição, cômodo e empresa): qualquer usuário vinculado à obra pode, independentemente de quem o criou. A disciplina e a posição não mudam na edição. **Excluir** um pin: só o usuário que o criou, o gerente da obra e o admin da organização. Excluir apaga as fotos do pin, e o número dele não volta a ser usado. As fotos de um pin salvo mudam por rotas próprias, não pela edição: **incluir e trocar** uma foto vale para quem escreve no pin (gerente, assistente e admin); **apagar** uma foto segue a regra de excluir o pin, e a última foto fica. Cada mudança de foto grava uma linha `photos_changed` no histórico do pin | M |
| RF-509 | Criar pin exige **uma a três fotos**; depois de salvo, o pin aceita até três fotos **no total**, contando as já salvas (a quarta responde `409 PIN_PHOTO_LIMIT`). A foto incluída depois, e a que troca outra, passam pela mesma confirmação de arquivo e miniatura. **Girar** uma foto salva é trabalho do celular: ele regrava a foto e a miniatura já giradas, como o recorte faz, e as envia pela troca; a API não gira imagem. Apagar uma foto compacta as posições, e o arquivo que o pin deixa de usar é removido, sem cópia para o relatório. Na tela, a foto escolhida abre num **visor** de borda a borda no celular (diálogo no computador), o mesmo ao tocar a miniatura depois, com as ações nomeadas e sempre visíveis: **Girar** (um toque, 90 graus), **Recortar** (retângulo com Confirmar e Cancelar; reduz para 2048 px no lado maior, JPEG 0,8), **Trocar** e **Apagar** (as duas com confirmação) e **Concluir** para sair. Não há botão Salvar para a foto: no pin salvo, cada giro, recorte ou troca grava na hora pela API; no rascunho, a edição muda a cópia do aparelho e a versão editada sobe de novo em segundo plano. Incluir fica no botão Foto da fileira, que some com três fotos (contando as que ainda não foram salvas). Se a gravação de uma foto incluída ou editada falha, a foto fica no aparelho, na fileira ou no visor, com **Tentar de novo**, que reenvia os mesmos arquivos; sair do pin e voltar a mantém, sair do visor com uma edição não salva pergunta antes, e recarregar a página a perde, como em toda ação sem campos (ADR 0089); Apagar some quando só resta uma foto salva e para o assistente que não criou o pin; obra entregue só mostra a foto. Cada foto inclui uma miniatura; os dois arquivos precisam estar confirmados na mesma obra antes de gravar o pin. A foto e a miniatura sobem ao servidor **assim que a foto é tirada**, em segundo plano; a que não subiu, por falta de sinal, sobe de novo no Salvar pin. Se a sessão cai e a página recarrega, o rascunho volta com as fotos já enviadas, mostradas do servidor; uma foto que não chegou ao servidor sai do rascunho com aviso. Se **Salvar pin** detectar um arquivo que a API já limpou, o app reenvia o que ainda está no formulário e tenta salvar sem outro toque. Se a foto só veio do rascunho restaurado, o app retira a foto indisponível com o mesmo aviso e deixa o rascunho aberto para conferência | M |
| RF-510 | Registro de data/hora de criação e de conclusão do pin, com quem concluiu. Reabrir limpa a conclusão, e concluir um pin já concluído não muda nada | S |
| RF-511 | **Fila offline**: criar pin e tirar foto sem rede, guardados localmente e enviados **ao reabrir o app com sinal**, com indicador visível de quantos itens estão pendentes | S |
| RF-512 | Comentário no pin é texto simples, de 1 a 500 caracteres, sem anexo. Quem escreve na obra comenta; quem tem acesso lê, também depois da entrega. O histórico mistura comentários e linhas automáticas (concluído, reaberto, editado, movido, empresa trocada e fotos alteradas), da mais antiga para a mais nova. Cada linha automática nasce na mesma transação da mudança; uma mudança que não altera nada não gera linha. Editado cobre título, descrição e cômodo. Empresa trocada cobre definir, trocar ou limpar a empresa. Fotos alteradas cobre incluir, trocar ou apagar uma foto do pin salvo. Excluir o pin apaga os eventos. Obra entregue recusa o comentário | C |
| RF-513 | Foto e miniatura de pin que **nenhum pin usa**, confirmadas há mais de **1 hora**, saem do armazenamento e do banco no próximo pedido de envio de arquivo da obra, até 50 por pedido. Isso cobre o rascunho cancelado e a foto tirada do rascunho antes de salvar. A 1 hora deixa o formulário ainda aberto salvar o pin com a foto já enviada. Planta e arquivo que algum pin usa ficam. Se o armazenamento falhar, o registro fica para o próximo pedido | S |

## 6. Unidade

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-601 | Ficha da unidade com **status**: em checklist · liberado para execução · em execução · liberado para reconferência · concluída | M |
| RF-602 | Campos da unidade: data prevista de início, empresas executoras por disciplina, vendida/não vendida, observações internas | M |
| RF-603 | Contagem de pins pendentes **por disciplina** no local (unidade, andar ou área comum), somando a planta própria, a Geral e as revisões anteriores. Pin concluído não entra. A fachada mostra a soma desses pendentes em cada local | M |
| RF-604 | Navegação: obra → torre → andar → unidade → disciplina → planta. Unidade, andar e área comum têm as abas **Planta** e **Local**. Unidade e área comum abrem em Planta; o andar abre em Local, com a lista de unidades. Aba e planta selecionadas podem ser reabertas pelo endereço | M |
| RF-605 | Filtro de pins da unidade por disciplina, status e empresa executora | S |

## 7. Relatórios (entrega ao obreiro)

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-701 | Exportar relatório em **PDF** contendo os itens, as fotos atuais do pin (foto apagada ou trocada não aparece), a planta com a posição dos pins e o significado de cada pin | M |
| RF-702 | Escopo granular da exportação: por cômodo, por unidade, por andar, por área comum, por disciplina ou pela obra inteira | M |
| RF-703 | O relatório por disciplina inclui os pins daquela disciplina **onde quer que estejam** — na planta específica ou na Geral (RF-411) | M |
| RF-704 | O PDF é **legível impresso em preto e branco** — o relatório vai para a mão do obreiro em papel (ver RNF-07) | M |
| RF-705 | Filtrar o relatório por empresa executora e por status | S |
| RF-706 | Com o relatório gerado, o usuário pode **baixar o PDF, imprimir ou compartilhar pelo próprio sistema do aparelho** (WhatsApp, e-mail, o que estiver instalado). **A plataforma não envia e-mail** | M |
| RF-707 | O relatório sai com o layout, o logo e a marca d'água do **BluPrint**. A marca da construtora não aparece | C |

## 8. Dashboards

| ID | Requisito | Prio |
| --- | --- | --- |
| RF-801 | Dashboard geral da obra com **mapa de unidades colorido por status**, seguindo a paleta do topo deste documento | M |
| RF-802 | Clicar em uma unidade abre o **dashboard daquela unidade**, com as pendências por disciplina | M |
| RF-803 | Visão por empresa executora: quais unidades cada uma é responsável, com a data prevista, e as unidades sem empresa | M |
| RF-804 | Indicadores gerais da obra: pins resolvidos × pendentes e disciplina com mais pendências | S |
| RF-805 | Exportar os dados do dashboard (PDF/planilha) para apresentar em reunião | S |
| RF-806 | Painel de acompanhamento dos assistentes, visível para **gerentes de obra e admin**: quantos pins cada assistente criou e a situação deles (pendentes × concluídos). É medida de volume levantado, não ranking de desempenho — o status depende da empreiteira que executa, não de quem criou o pin | S |
| RF-807 | Divisão de unidades por assistente responsável (setorização da equipe) | C |
| RF-808 | As **áreas comuns aparecem em faixa própria** no dashboard geral, separada do mapa de unidades do RF-801: um bloco por área (hall, garagem, salão de festas, fachada…), rotulado pelo nome e medido pela **contagem de pendências**, não pela paleta de status da unidade. Área comum não tem número nem status de venda, e o ciclo de status da unidade (RF-601) não se aplica a ela. Clicar no bloco abre o dashboard daquela área, como o RF-802 faz com a unidade | M |

---

## Requisitos não funcionais

| ID | Requisito | Prio |
| --- | --- | --- |
| RNF-01 | **Aplicação web mobile-first**: o uso principal é em campo, no celular, dentro do apartamento em obra. App nativo instalável fica para depois de produção | M |
| RNF-02 | A mesma aplicação no desktop, com layout mais denso para configuração da obra e dashboards | M |
| RNF-03 | Isolamento de dados em três níveis: super admin vê só metadados de organização e licença; admin vê a organização inteira; gerente e assistente veem só as obras a que estão vinculados, com o papel daquele vínculo | M |
| RNF-04 | Autenticação segura e sessão persistente: a sessão se renova com o uso e cai após 8 h sem uso (o usuário não reloga durante a jornada em campo, mas não fica logado de um dia para o outro sem uso) | M |
| RNF-05 | Interface em **português (pt-BR)** | M |
| RNF-06 | Criar um pin em poucos toques, usável com uma mão, com luva e sob sol forte (contraste alto, alvos de toque grandes) | M |
| RNF-07 | Status e disciplina nunca comunicados **só por cor** — sempre com rótulo, ícone ou legenda junto (daltonismo, impressão em P&B) | M |
| RNF-08 | Cor de pin legível sobre planta clara: nada de tons claros sem contorno, porque a planta é branca com linhas finas e o uso é sob sol | M |
| RNF-09 | Compressão automática das fotos no upload, sem perder legibilidade do problema | M |
| RNF-10 | Escala alvo: obra com múltiplas torres, ~500 unidades e dezenas de milhares de pins e fotos sem degradação | M |
| RNF-11 | Abrir a planta com os pins renderizados em até ~3s em 4G | S |
| RNF-12 | Funcionamento com conectividade ruim ou intermitente (áreas internas de obra, subsolo). No navegador não existe sincronização com o app fechado — ver `docs/adr/0038-offline-limit-in-the-browser.md` | S |
| RNF-13 | Backup diário e política de retenção das fotos e dos dados da obra | S |
| RNF-14 | Conformidade com a LGPD: fotos, dados dos usuários, base legal, exclusão a pedido (a própria conta, RF-148) e a barreira de acesso do super admin (RF-105) | S |
| RNF-15 | Custo de armazenamento de imagens previsível e monitorado (fotos são o maior volume) | S |
| RNF-16 | Rastreabilidade: toda ação relevante identifica autor, obra e horário | S |
| RNF-17 | Disponibilidade ≥ 99% em horário comercial | S |
| RNF-18 | Acessibilidade (contraste, tamanho de fonte ajustável) | C |
| RNF-19 | Suporte a plantas em PDF vetorial ou escaneado, além de imagem. O PDF é lido no aparelho (iOS 18 ou Safari 18 ou mais novo nos aparelhos da Apple), e a planta guardada é a página escolhida em PNG | C |
| RNF-20 | Instalável na tela de início do celular (PWA), abrindo em tela cheia, sem barra do navegador | S |
| RNF-21 | Aviso ao usuário quando houver itens na fila offline há mais de 24h — o navegador pode descartar o armazenamento local sem avisar | S |

---

## Pontos em aberto

Nenhum no momento. A última pendência foi fechada em 01/09: a área comum no dashboard geral entra em faixa própria (RF-808).

## Como usar este documento

- Este arquivo é a **fonte da verdade** dos requisitos. Mudança de regra entra por **pull request** aqui, não em issue.
- Requisito **não vira issue um a um**: um flow pode virar uma task só, e um requisito que atravessa modelo, tela e validação vira várias.
- A issue **cita o ID** (RF-xxx / RNF-xx) e linka este arquivo; nunca copia o texto do requisito — duas versões da mesma regra é como elas divergem.
- O **glossário** (termo em inglês usado no código ↔ termo deste documento) está em `CONTEXT.md`, e o **porquê** das decisões de produto e técnicas está em `docs/adr/`.
- **IDs são estáveis**: requisito novo entra no fim do bloco do seu módulo, sem renumerar os existentes.
