# 乙4 RPG ～危険物の世界～

乙種第4類危険物取扱者試験の合格を目指す、コマンドで戦うブラウザRPG。iPhoneのホーム画面に追加して遊ぶ。仕様は『乙4 RPG 共同開発仕様書』（最新版：v1.9）を参照。

## 中身
- 物語：序章（村）→ 第1章 法令の国（ホアン）→ 第2章 物理・化学の国（ケミ）→ 第3章 危険物の国（セキユ）→ 終章 試練の塔（4人）→ エピローグ。続きの物語として、後日談「火の国」（第1・2・3・5・6類の5つの町）。終章のあとで進むかエンディングを見るかを選べ、エンディングのあとも村の老師から出発できる。法令の国の街道には「工事の現場」（L3のボスのあと）もある
- 出題範囲：81項目（法令47・物理化学22・性質消火12）をすべて扱う。どの問題も、ゲームの中で先に教えてから出す
- 戦闘：クイズ形式。こちらの攻撃も敵の攻撃も問題で決まる。ボス・中ボスには、その章で苦手だった問題が混ざる
- 復習：宿屋の手紙、「にがて」、間隔をあけた復習（0・1・2・4・7・16日）
- にがてのまとめ：町・章・物語をクリアするたびに、科目別の正答率と苦手な出題範囲の項目（教わった場所つき）を表示し、その場で練習できる
- 試験センター（タイトル画面）：
  - 本番模試：模試専用問題210問（6回分）。物語クリア後。途中再開・時間切れ自動提出
  - 練習模試：本番形式／科目免除（性質・消火のみ）／苦手中心
  - 再挑戦模試：6回分を受け終えた後
  - 結果：科目別の得点、合否、まちがえた問題の見直し、次に復習する場所

## 起動方法
- GitHub Pages：このフォルダの中身をリポジトリの直下に置き、Settings → Pages で公開する。`https://kenji111w-tech.github.io/（リポジトリ名）/` で開ける。
- 手元で試す：`python3 -m http.server` を実行し、`http://localhost:8000/` を開く（ファイルを直接開くと問題データを読めない）。

## ファイル構成
- index.html：入口 ／ css/style.css：画面デザイン ／ sw.js：オフライン対応（VERSION は js/util.js の APP_VERSION とそろえる）
- js/game.js：本体（タイトル・物語・施設・メニュー・届出・試験センター）
- js/battle.js：戦闘 ／ js/exam.js：模擬試験 ／ js/field3d.js・js/field.js：移動 ／ js/ui.js：窓・出題 ／ js/learn.js：学習記録・復習・学習時間・バックアップ
- js/art.js・js/sprites.js：人物・魔物・背景の絵（コードで描画） ／ js/util.js：共通
- data/questions.json：問題（練習・模試専用・導入） ／ data/world.json：地図・ステージ・敵・技 ／ data/syllabus.json：出題範囲81項目
- tools/：開発用（公開には不要）
  - make_questions.py：問題データを作る（古い。今は走らせない）
  - check_taught.py：教える前に問う問題がないか ／ check_terms.py：用語が説明より先に出ていないか ／ coverage.py：出題範囲の網羅 ／ check_length.py：正解だけが長い選択肢のかたより
  - playthrough.py：自動プレイ（`python3 tools/playthrough.py 0.75 7 all|ch2|ch3|ch3late`）／ smoke.py：起動確認
  - あそびばのテスト：test_fire.py（消火の実験室）・test_fire_size.py・test_miniopen.py・test_playopen.py・test_playdeep.py・test_minisize.py・test_bossnote.py（使い方は docs/HANDOVER.md の「12-26 朝のまとめ」）
  - まとめて：`bash tools/test_asobiba.sh 8765`。smoke・regress・regress3・test_controls・test_sound・test_pics・test_exam・test_story・test_aiko・monkey なども、だめなときは rc=1 で終わる（12-26）
  - 負けたあと：`python3 tools/test_lose.py otsu4`（HP 1 でボスに負け、宿屋にもどり回復し、また歩けるか）
  - 記録の読み込み：`python3 tools/test_resume.py otsu4`（届出→読み直し→つづきから で、済んだステージ・場所・レベル・お金が同じか）
  - バックアップ：`python3 tools/test_backup.py otsu4`（書き出した文字を、記録の無い状態で貼り付けて読み込み、つづきから で記録が戻るか）
  - オフライン：`python3 tools/test_offline.py otsu4`（service worker がファイルを持ったあと、ネットを切って読み直し、はじめから で地図に立つ・ミニゲームが開くか）
  - オフライン用の一覧：`python3 tools/check_swfiles.py`（ゲームが読むファイルが sw.js の FILES に入っているか。サーバー不要）
  - 全部の地図：`python3 tools/test_maps.py otsu4`（地図を1つずつ開き、エラー・3Dの画面・村人と出来事の座標を見る）
  - 地図の道：`python3 tools/check_reach.py`（入口から壁を通らずに、村人のとなり・出来事まで歩いて行けるか。サーバー不要）
  - ステージの順番：`python3 tools/check_order.py`（need の輪・地図に置かれていないステージ・あそびばの unlock。サーバー不要）
  - 問題とそれを使う所のつながり：`python3 tools/check_links.py`（練習問題が0問のステージ・敵の area に問題が有るか・あそびばが復習に回す kid が問題の knowledge_id に有るか。模試の回ごとの数も出す。サーバー不要）
  - 問題1つ1つの形：`python3 tools/check_qshape.py`（同じ選択肢が2つ・answer が範囲外・問題文や解説が空・選択肢ごとの解説の数・id の重複・同じ町で同じ文と選択肢の重複・出典の欄が空。サーバー不要）
  - 出典の欄：`python3 tools/check_sources.py`（出典 URL のドメインが公的か、道具の中の「認めた所」の表に有るか・同じ出典名に別の URL が無いか。FACTS.md にそのまま無い URL の数も出す。サーバー不要）
  - 根拠の条と出典欄：`python3 tools/check_refs.py`（根拠の条 legal_reference の法令と、e-Gov の出典欄の法令が同じか。略称の表は FACTS・データにある略称だけ。告示・通達は元の法令にもとづくものとして数えない。`-v` で問題ごとに出す。サーバー不要）
  - 外から読みこむもの：`python3 tools/check_external.py`（index.html・js・css・sw.js・manifest の http(s):// を数え、道具の中の表に無いものがあれば失敗。注釈の中の URL は数えない。サーバー不要）
  - 解説の中の出典名：`python3 tools/check_expsrc.py`（解説のかっこに書いた機関名と、出典欄の URL の機関が同じか。2つ目の事実を別の資料で確かめたものは tools/expsrc_ok.txt に理由つきで書いて数えない。`-v` で問題ごとに出す。サーバー不要）
  - 数字：`python3 tools/check_nums.py`（正しい選択肢と解説に書いた数字＋単位が docs/FACTS.md にあるかを数える。まちがいの選択肢・問題文の数字・条の番号は見ない。計算の答えなど、確かめたものは tools/nums_ok.txt に理由つきで書いて数えない。数えるだけで失敗にはしない。`-v` で問題ごとに出す。サーバー不要）
  - 言い切り：`python3 tools/check_strong.py`（解説・ヒントと問題以外の文から「必ず・絶対・すべて・全部・決して・いつも・一番・最も・しかない」などを含む文を集める。こつの文・合言葉のわな・絵の SVG は数えない。資料と同じ強さと確かめた文や物語の文は tools/strong_ok.txt に理由つきで書いて数えない。数えるだけで失敗にはしない。`-v` で文ごとに出す。サーバー不要）
  - 期限つきの事実：`python3 tools/check_dates.py`（問題と data/ の文から「〜年〜月まで・以前・限り」を拾い、和暦を西暦に直して今日より前に切れたものを出す。`-s` で「〜から・以降・施行」を拾い、まだ始まっていないもの、始まったのに「予定・これから」と書いたものを出す。数えない文は tools/dates_ok.txt・dates_ok_s.txt。`--today=YYYY-MM-DD` で日付を変えられる。数えるだけで失敗にはしない。サーバー不要）
    - `-a` で正しい選択肢と選択肢ごとの説明を見て、語に「だけ・のみ・限る」も足す（数えない文は tools/strong_ok_a.txt）
    - `-q` で○×問題（答えが「適切」）の問題文、`-j` でミニゲームとまとめ表（数えない文は tools/strong_ok_q.txt・strong_ok_j.txt）
    - `-a` でヒントと選択肢ごとの説明（数えない問題は tools/nums_ok_a.txt）、`-w` で問題以外の文（町の人・合言葉・授業文・絵の説明など。絵の SVG と「1人」「1回」は数えない。数えない文は tools/nums_ok_w.txt）
    - `-j` でミニゲームとまとめ表（js/minidata.js・fire.js・oboe.js の文字列。数えない文は tools/nums_ok_j.txt）

## 更新方法
今は tools/make_questions.py を実行しない（実行すると、あとから data/ に直接入れた直しが消える）。問題・授業・合言葉・仲間は data/questions.json・data/world.json・data/aikotoba.json・data/characters.json を直接直す。tools/apply_story.py（story_data.py）・fire_world.py（fire_spec.py）・aikotoba.py・characters.py も古く、実行すると直した文が古い文にもどるので、頭で止めてある（FORCE=1 のときだけ動く）。以下は最初に作ったときの手順：
問題を直すときは tools/make_questions.py を編集して `python3 tools/make_questions.py data/questions.json` を実行する。選択肢の長さをそろえる差し替えは tools/choice_fix_*.py（FIX：まちがい選択肢の差し替え、ANS：正解を短く、ONE：まちがい選択肢を1つ長く）。Gemini確認用ファイルは gemini_mock.py・gemini_changed.py で作る。review_status が verified でない問題は「確認前の問題」と表示される（試作品の開発モード）。

## バックアップ
役場またはタイトルの「バックアップ」から、ファイルまたはテキストで書き出し・読み込みできる。Safari版とホーム画面版はデータが別なので、移すときはこの機能を使う。
