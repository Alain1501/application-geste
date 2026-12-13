/* Messages d'encouragement et messages cachés des jeux (phrases simples, sans information médicale) */
(function(){var N={
fr:["Bravo !","Continuez !","Quel champion !","Super !","Vaccinez-vous !","Parlez-en à l’équipe","Protégé !"],
en:["Great!","Keep going!","What a champion!","Super!","Get vaccinated!","Ask the team","Protected!"],
ar:["أحسنت!","واصل!","يا له من بطل!","رائع!","تطعّموا!","اسألوا الفريق","محمي!"],
tr:["Bravo!","Devam!","Ne şampiyon!","Harika!","Aşı olun!","Ekibe danışın","Korunuyorsun!"],
ps:["ښه!","دوام ورکړئ!","څومره اتل!","زبردسته!","واکسین واخلئ!","له ډلې سره خبرې وکړئ","ساتل شوی!"],
prs:["آفرین!","ادامه دهید!","چه قهرمانی!","عالی!","واکسن بزنید!","با تیم صحبت کنید","محافظت شدی!"],
ka:["ყოჩაღ!","განაგრძეთ!","რა ჩემპიონია!","შესანიშნავია!","აიცრით!","ესაუბრეთ გუნდს","დაცული ხარ!"],
es:["¡Bravo!","¡Sigue!","¡Qué campeón!","¡Genial!","¡Vacúnate!","Habla con el equipo","¡Protegido!"],
ro:["Bravo!","Continuă!","Ce campion!","Super!","Vaccinează-te!","Vorbiți cu echipa","Protejat!"],
uk:["Браво!","Так тримати!","Який чемпіон!","Чудово!","Вакцинуйтеся!","Зверніться до команди","Захищено!"],
ru:["Браво!","Так держать!","Какой чемпион!","Отлично!","Вакцинируйтесь!","Обратитесь к команде","Защищено!"],
sq:["Bravo!","Vazhdo!","Sa kampion!","Shkëlqyeshëm!","Vaksinohuni!","Flisni me ekipin","I mbrojtur!"],
pt:["Bravo!","Continue!","Que campeão!","Ótimo!","Vacine-se!","Fale com a equipa","Protegido!"],
zh:["太棒了！","继续！","真是冠军！","太好了！","请接种疫苗！","请咨询团队","受到保护！"],
am:["ጎበዝ!","ቀጥሉ!","እንዴት ያለ ሻምፒዮን!","በጣም ጥሩ!","ይከተቡ!","ቡድኑን ይጠይቁ","ተጠብቀዋል!"],
ku:["Bira!","Bidomîne!","Çi şampiyon!","Pir baş!","Xwe vaksîne bikin!","Bi tîmê re bipeyivin","Parastî!"]};
N.mo=N.ro;
var K=["m1","m2","m3","m4","h1","h2","h3"];
for(var l in N){if(!window.STR[l])continue;for(var i=0;i<K.length;i++)window.STR[l][K[i]]=N[l][i];}})();
