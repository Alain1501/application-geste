/* Menu des jeux */
(function(){var N={
fr:["Choisissez un jeu","Espace","Ninja","Taupes","Briques","Vol"],
en:["Choose a game","Space","Ninja","Whack","Bricks","Flight"],
ar:["اختر لعبة","فضاء","نينجا","خلد","طوب","طيران"],
tr:["Bir oyun seçin","Uzay","Ninja","Köstebek","Tuğla","Uçuş"],
ps:["یو لوبه غوره کړئ","فضا","نینجا","موږک","خښتې","الوتنه"],
prs:["یک بازی انتخاب کنید","فضا","نینجا","موش","خشت","پرواز"],
ka:["აირჩიეთ თამაში","კოსმოსი","ნინძა","თხუნელა","აგური","ფრენა"],
es:["Elige un juego","Espacio","Ninja","Topos","Ladrillos","Vuelo"],
ro:["Alege un joc","Spațiu","Ninja","Cârtițe","Cărămizi","Zbor"],
uk:["Оберіть гру","Космос","Ніндзя","Кроти","Цегла","Політ"],
ru:["Выберите игру","Космос","Ниндзя","Кроты","Кирпичи","Полёт"],
sq:["Zgjidhni një lojë","Hapësira","Ninxha","Goditja","Tulla","Fluturim"],
pt:["Escolha um jogo","Espaço","Ninja","Toupeiras","Tijolos","Voo"],
zh:["选择一个游戏","太空","忍者","打地鼠","打砖块","飞行"],
am:["ጨዋታ ይምረጡ","ጠፈር","ኒንጃ","ምት","ጡቦች","በረራ"],
ku:["Lîstikek hilbijêrin","Fezayê","Ninja","Kurmik","Kerpîç","Firîn"]};
N.mo=N.ro;
var K=["menuTitle","gSpace","gNinja","gWhack","gBrick","gFlap"];
for(var l in N){if(!window.STR[l])continue;window.STR[l].gPong='Pong';for(var i=0;i<K.length;i++)window.STR[l][K[i]]=N[l][i];}})();
