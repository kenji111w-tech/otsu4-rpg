# 確かめた事実と出典

攻略サイトの図に使った数字。公式（国・自治体）の資料で確かめたものだけを書く。

| 事実 | 出典 | 確かめた日 |
|---|---|---|
| 特殊引火物＝発火点100℃以下、または引火点−20℃以下かつ沸点40℃以下 | 消防法 別表第一 備考十一（総務省消防庁の掲載ページ https://www.fdma.go.jp/relocation/kasai_yobo/about_shiken_unpan/houbeppyou.html ） | 2026-12-14 |
| 第1石油類＝引火点21℃未満／アルコール類＝炭素数1〜3の飽和1価アルコール | 同 備考十二・十三（同ページ） | 2026-12-14 |
| 第2石油類＝21℃以上70℃未満、第3＝70℃以上200℃未満、第4＝200℃以上250℃未満、動植物油類＝250℃未満 | 同 備考十四〜十七（同ページ、消防庁 e-college 資料 https://www.fdma.go.jp/relocation/e-college/pdf/08-1-1.pdf ） | 2026-12-14 |
| 第4類の指定数量：特殊引火物50L、第1石油類200L（水溶性400L）、アルコール類400L、第2石油類1,000L（2,000L）、第3石油類2,000L（4,000L）、第4石油類6,000L、動植物油類10,000L | 危険物の規制に関する政令 別表第三（仙台市の掲載 https://www.city.sendai.jp/kikenbutsu/documents/reibeppyou3.pdf ） | 2026-12-14 |
| リチウムイオン蓄電池の第2類・第4類だけの屋外貯蔵所の特例：容器に入れずに置ける、設備はキュービクル式、柵等のまわりに幅3m以上の空地、令16条1項1号（保安距離＝製造所の例）と4号（空地）は適用しない。令和8年4月3日公布、翌日施行 | 消防庁 報道資料（令和8年4月3日）https://www.fdma.go.jp/pressrelease/houdou/items/2057d9efeedbeade5ee02f13e42f33b7d08270bc.pdf 、総務省 https://www.soumu.go.jp/menu_news/s-news/01shoubo01_02001202.html | 2026-12-14（ゲームの Q2-3 の文と合っている） |
| 製造所の保有空地（令9条1項2号）：令和8年政令第115号で、ただし書が「隔壁の設置その他の防火上有効な措置として総務省令で定める措置を講じたときは、空地の幅を減じ、又は保有しないことができる」に変わった（令和8年4月4日施行） | 総務省 改正政令本文 https://www.soumu.go.jp/main_content/001067207.pdf | 2026-12-14（ゲームの D1-2「防火上有効な隔壁などの対策で減らせます」と合っている） |

## 第4類の物質（厚生労働省「職場のあんぜんサイト」モデルSDS）

2026-12-14 から、乙4の問題の出典を学校・予備校・出版社から公的な資料へ置きかえ中。物質の数値はモデルSDSの「9. 物理的及び化学的性質」。まとめは docs/sds/sds4.json。

| 物質 | 確かめた値 | 出典 | ゲームとの照合 |
|---|---|---|---|
| ジエチルエーテル | 引火点−45℃、発火点175℃、沸点35℃、燃焼範囲1.7〜48vol%、比重0.71、水にわずかに溶ける、光や空気で爆発性過酸化物、麻酔作用 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/60-29-7.html | 合う（燃焼範囲を書いていた選択肢は1.7〜48に直した） |
| 二硫化炭素 | 引火点−30℃、発火点90℃、沸点46℃、燃焼範囲0.6〜60vol%、比重1.26、水に2,160mg/L（溶けにくい） | https://anzeninfo.mhlw.go.jp/anzen/gmsds/75-15-0.html | 合う |
| アセトアルデヒド | 沸点20.1℃、引火点−38℃、発火点185℃、燃焼範囲4.1〜55vol%、水とよく混ざる、爆発性過酸化物 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/75-07-0.html | 沸点「約21℃」→「約20℃」に直した |
| 酸化プロピレン | 沸点34℃、引火点−37℃、水に溶ける、塩基・酸・金属塩化物で激しく重合 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/75-56-9.html | 合う |
| アセトン | 引火点−20℃、沸点56℃、発火点465℃、比重0.79、水に易溶、第1石油類水溶性 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/67-64-1.html | 合う |
| ガソリン | 引火点−45℃、発火点約300℃、燃焼範囲1.3〜6.0vol%、比重0.72〜0.76、蒸気比重3〜4、水に溶けない | https://anzeninfo.mhlw.go.jp/anzen/gmsds/0699.html | 燃焼範囲「1.4〜7.6」→「1.3〜6.0」、比重「0.65〜0.75」→「0.72〜0.76」に直した（問題・授業・あいことば・図鑑の絵・覚える表） |
| 自動車ガソリンはオレンジ色 | 品確法の強制規格（色：オレンジ色）、灯油の引火点40℃以上 | 関東経済産業局 https://www.kanto.meti.go.jp/seisaku/sekiyu_jigyo/data/standpanf_201705.pdf | 合う |
| ベンゼン | 引火点−11℃、融点5.5℃、沸点80℃、比重0.88、水に溶けにくい | https://anzeninfo.mhlw.go.jp/anzen/gmsds/71-43-2.html | 合う |
| トルエン | 引火点4.4℃、沸点111℃、比重0.87、水に溶けにくい | https://anzeninfo.mhlw.go.jp/anzen/gmsds/108-88-3.html | 合う |
| メタノール | 引火点12℃、沸点65℃、発火点464℃、視覚器・中枢神経の障害 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/67-56-1.html | 引火点「約11℃」→「約12℃」に直した |
| エタノール | 引火点13℃、沸点78.5℃ | https://anzeninfo.mhlw.go.jp/anzen/gmsds/64-17-5.html | 合う |
| 灯油 | 引火点37〜65℃（品確法の強制規格は40℃以上）、比重0.8、水に溶けない | https://anzeninfo.mhlw.go.jp/anzen/gmsds/8008-20-6.html | 合う |
| 軽油 | 引火点：モデルSDSは「≧71℃」「21〜55℃」、大阪府・福島県は「約40℃」と資料で値が分かれる | https://anzeninfo.mhlw.go.jp/anzen/gmsds/0716.html 、https://www.pref.osaka.lg.jp/hoantaisaku/kikenbutu/index.html | 「45℃以上」は公的な資料で確かめられない → 「常温より高い（第2石油類：21℃以上70℃未満）」に直した。魔物の名前「ヨンジュウゴ・ケイユ」→「ディーゼル・ケイユ」 |
| 酢酸 | 融点16.7℃、引火点39℃、沸点118℃、強い腐食性 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/64-19-7.html | 合う（融点約17℃） |
| キシレン | o・m・p の異性体（CAS が3つ）、第2石油類非水溶性 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/1330-20-7.html | 合う |
| 1-ブタノール | 引火点29〜35℃、沸点117〜118℃ | https://anzeninfo.mhlw.go.jp/anzen/gmsds/71-36-3.html | 合う |
| アニリン | 引火点70〜76℃、比重1.02（水より重い） | https://anzeninfo.mhlw.go.jp/anzen/gmsds/62-53-3.html | 合う |
| 灯油にガソリンが混ざると引火点が下がり危険 | 資源エネルギー庁：灯油の引火点の不適合（揮発油の混入）の事例 | https://www.enecho.meti.go.jp/category/resources_and_fuel/distribution/hinnkakuhou/231013.html | 合う |
| クロロベンゼン | 比重1.106（水より重い）、引火点27〜29℃、水に502mg/L（溶けにくい）、第2石油類非水溶性 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/0117.html | 合う |
| ニトロベンゼン | 比重1.20（水より重い）、引火点88℃、第3石油類非水溶性 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/98-95-3.html | 合う |
| クレオソート油 | 比重1.07〜1.08（水より重い）、水に不溶 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/0706.html | 合う |
| エチレングリコール | 水と混和、用途に不凍液、第3石油類水溶性 | https://anzeninfo.mhlw.go.jp/anzen/gmsds/107-21-1.html | 合う |
| 重油・第4石油類など高引火点の油は、燃え出すと消火が難しい（重油の引火点60℃以上） | 埼玉県危険物事故防止連絡会 | https://www.pref.saitama.lg.jp/documents/80304/10956_1.pdf | 合う |
| 第4類の多くは水より軽く水に溶けにくい、蒸気は空気より重い | 同 | https://www.pref.saitama.lg.jp/documents/80304/450303_1.pdf | 合う |
| ヨウ素価＝油脂100gに付加できるヨウ素のg数。大きいほど不飽和度が高い | 農林水産省 | https://www.maff.go.jp/j/syouan/seisaku/trans_fat/overseas/usa_i-value.html | 合う |
| 乾性油はヨウ素価130以上、半乾性油は100〜130、不乾性油は100以下（目安）。アマニ油は乾性（約181）、綿実油・菜種油・胡麻油は半乾性、オリーブ油・落花生油・ヒマシ油・アーモンド油は不乾性。油脂の自然発火は不飽和脂肪酸の酸化発熱による | 東京消防庁 消防技術安全所報47号 | https://www.tfd.metro.tokyo.lg.jp/hp-gijyutuka/shyohou2/47/47-15.pdf | キリ油・ツバキ油・ヤシ油の分類は公的資料で確かめられない → 問題からはずし、確かめた油に入れかえた。動植物油の「比重0.9」「引火点は多くが200℃以上」も確かめられない → はずした |
| 消火設備の区分：第1種＝屋内・屋外消火栓設備、第2種＝スプリンクラー設備、第3種＝水蒸気・水噴霧・泡・不活性ガス・ハロゲン化物・粉末消火設備、第4種＝大型消火器、第5種＝小型消火器（乾燥砂・水バケツ等を含む） | 稲沢市「消火設備の設置基準」（政令第20条） | https://www.city.inazawa.aichi.jp/cmsfiles/contents/0000003/3727/88.pdf | 合う |
| 霧状の強化液を放射する消火器は、棒状と違い油火災・電気火災にも適応（政令別表第五） | 西尾市 消火設備 | https://www.city.nishio.aichi.jp/_res/projects/default_project/_page_/001/009/468/24.pdf | 合う |
