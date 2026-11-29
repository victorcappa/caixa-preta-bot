# System map

Task-to-file lookup. Search symbols before opening large files.

## Core runtime

- Show state or reset -> `lib/showState.js` -> relevant reducer/director -> owning API route.
- Multiwindow realtime/drift -> `lib/publicRealtime.js` -> `public/public-realtime-worker.js` -> `app/api/events/route.js` / `app/api/state/route.js`. Shared SSE; bounded polling fallback, no tab leader.
- Projection window registration/navigation -> `components/ProjectionWindowClient.js` -> `app/api/projection/route.js` -> `lib/projectionScreens.js`.
- Public/private screen registry -> `lib/projectionScreens.js` and `lib/controllerSurfaces.js`.
- Global stop -> `app/api/operator/route.js` (`stopAllRoutines`) -> `lib/stopAllSignal.js` -> media consumers.
- Snapshot/restart recovery -> `lib/showState.js` -> `lib/showSessionPersistence.js` -> `app/api/show-session/route.js` -> `components/OperatorConsole.js`.
- Emergency Mode and health -> `app/api/reliability/route.js`, `lib/externalRequestControl.js`, and `app/api/health/route.js`.

## Public chatbot and model

- Revealed Operator / private conversation / personality -> `OPERATOR_PUBLICO.md`, `app/api/operator-public/route.js`, `lib/operatorPublic.js`, and `lib/showState.js`.
- Right-menu launcher -> `components/OperatorPublicLauncher.js` in `components/SceneZeroController.js`; private controls/monitor -> `components/PublicOperatorControls.js` and `components/OperatorLivePreview.js`.
- LIVE reply pacing -> `components/OperatorTypedReply.js`, using private `robotSound` typing speed/punctuation pause; completed history is restored immediately.
- Live training punctuation/paragraph holds -> `lib/liveTrainingTyping.js`, passed to `components/OperatorTypedReply.js`; letters retain shared speed, streamed blank lines receive one hold.
- Training conversation/feedback -> `components/TrainingConsole.js`, `app/api/training/`, and `lib/training.js`; visible composer sends by Enter or button and preserves the draft after errors.
- Live training -> `components/LiveTraining.js`, `/treino-ao-vivo/controle`, `/api/live-training`; old public route redirects to control; no projection navigation; typing audio/status/test -> composer and `RobotSoundEngine`; retractable menu -> `LiveTrainingController.js`, `live-training-header` settings scope; state -> `lib/liveTraining.js`; repertoire -> `lib/liveTrainingContext.js`; shared 11-parameter panel -> `PublicOperatorControls.js`, `lib/operatorPublic.js`, `/api/operator-public`. Operation: `docs/TREINO_AO_VIVO.md`.
- Editable public conversation/sliders reuse `components/PublicOperatorControls.js` with `publicSurface`; private operational commands remain outside the projection.
- Projection calibration `/?menu` -> `components/ProjectionMenu.js`, `PublicCompositionControls.js`, `PublicModule.js`, `lib/publicComposition.js`; bot/Tarot text fitting -> `lib/useProjectionTextFit.js`; preferences sync via the operator API/SSE.
- Default public 65/35 layout -> `app/layout.js` -> `components/ProjectionOperatorSurface.js` -> `components/PublicOperatorLayout.js`.

- Bot parameters tab -> `app/operator/page.js`, `components/OperatorBotSettings.js`, `components/RobotSoundControls.js`, and `components/PublicOperatorControls.js` (`parametersOnly`); timing helpers in `lib/robot-sound/state.js`. Save acknowledgement/dirty-field merging lives in `RobotSoundControls`; `_refreshRobotSoundSettings` in `lib/showState.js` refreshes the live normalization after development reload. The technical console remains in the Principal OP drawer.
- Image-to-3D -> `components/Model3DController.js`, `app/api/modelo-3d/`, `lib/model-3d/`, `scripts/model-3d-worker.cjs`; RunPod admission -> `submissionGuard.cjs`; GLB video -> `browserRender.cjs`; operation -> `docs/MODELO_3D.md`.
- Mac splat/video/ETA/Downloads -> `lib/model-3d/` (`localSharp`, `splatVideo`, `downloads`, `splatViewer`); render -> `scripts/model-3d-sharp*`, `model-3d-splat-render.mjs`; guide -> `docs/MODELO_3D.md`.
- Persistent current operator/Tarot choices -> `lib/operatorPreferences.js`, `lib/showState.js`, `/api/operator-preferences`, `components/OperatorPreferencesStatus.js`; form-only settings -> `lib/controllerSettings.js`, `/api/controller-settings`, `lib/useControllerSettings.js`; serialized saves -> `lib/settingsSaveQueue.js`; scope/activation -> `docs/PREFERENCIAS_OPERADOR.md`; checks -> `scripts/operator-preferences-*.js`.
- Public text/layout/typing -> `components/Chat.js` and `components/Chat.module.css`.
- Visual performance event -> `components/PerformanceLayer.js` -> `lib/performanceEvents.js`.
- Chat request/model envelope -> `app/api/chat/route.js` -> `lib/openai.js`.
- OpenAI timeout/local fallback -> `lib/externalRequestControl.js` -> `lib/showFallback.js` -> normal chat message/typewriter flow.
- Public render containment -> `components/PublicErrorBoundary.js`, `app/global-error.js`, and `app/not-found.js`.
- System prompt -> `prompts/buildSystemPrompt.js` -> `prompts/personality.js`, `prompts/rules.js`, `prompts/modes.js`.
- Play knowledge -> `lib/knowledge.js` (permanent map), `lib/showMemory.js` (full PDF/current authored texts/reference retrieval), `knowledge/sources/texto-caixa-preta.json`; extraction/audit -> `scripts/show-memory-sync.py`, `scripts/show-memory-audit.js`. Commands and limits: `docs/TREINO_AO_VIVO.md`.
- References / collective influence -> `/referencias`, `components/ReferenceArchive.js`, `ReferenceArchiveScene.js`, `lib/referenceLibrary.js`; 35-person public research -> `knowledge/collective/`, `lib/collectiveMemory.js`, shared prompt. Original books view -> `components/ReferenceBooksScene.js` (Livros 3D; shared filters/selection). Island -> `lib/createReferenceIsland.js`, `lib/referenceIsland.js`, 14 local models/manifest; slow moving suns/color fades -> `lib/createReferenceSuns.js`; colored terrain/sun hologram shaders -> `lib/referenceHologram.js`; Tudo displays the complete catalogue on an expanded island; screen-space fragment/mesh selection -> `lib/referencePicking.js`; Pessoas shows all 35 concurrently and hides scenic objects/tools; floating/pulsing surface fragments and touch assembly -> `lib/createReferenceFragments.js`; touching things preserves filters and approaches their content; tools require explicit use. As Coisas props/actions/sourced Morel mirror -> `lib/referenceThings.js`, `lib/createReferenceThing.js`; 35 archive-only bios/object reasons -> `data/reference-biographies.json`; private experiments -> `lib/referenceExperiment.js`, `app/api/reference-experiment/route.js`. Dissertation: 182 pages. Scope/limits/checks: `docs/REFERENCIAS.md`.
- Web research policy/state -> `lib/research/ResearchDirector.js`; requested live-training/Tarot hosted search -> `lib/openai.js`; public source links -> `lib/research/webSources.js`, `components/ResearchSources.js`; checks -> `scripts/training-web-search-test.js`. Scope: `docs/autonomia-pesquisa.md`.

## Scene Zero

- Overall private UI -> `components/SceneZeroController.js`.
- Free forward/back side-index navigation -> `navigateToSection` in that UI -> POST `/api/scene-zero` (`navigate`) -> `lib/showState.js`. `npm run test:scene-zero:navigation`: isolated API/store and mocked model. `npm run test:scene-zero:navigation:browser`: isolated source copy, intercepted APIs/Chromium; no live-show writes or physical-device proof. Sources: `scripts/scene-zero-navigation-test.js`, `scripts/scene-zero-navigation-browser-test.js`.
- API orchestration and delayed sequences -> `app/api/scene-zero/route.js`.
- Scene Zero state shape -> `lib/scene-zero/state.js`; integration -> `lib/showState.js` (`controlSceneZero`).
- Boot/BIOS/unlock copy and timings -> `data/scene-zero-unlock.js`; transitions -> `lib/scene-zero/unlock.js`.
- Public BIOS/unlock/countdown rendering -> `components/SceneZeroProjectionLayer.js` and its CSS module.
- Private microphone -> `components/ControllerMicrophone.js`, `lib/controllerMicrophone.js`, `lib/useControllerMicrophone.js`; one capture across private SPA routes, audio-clock meter in `lib/audienceMicrophoneMeter.js` / `public/audio-worklets/audience-meter.js`, lifecycle/device/display recovery. Public receives numeric level only. Recovery checks: `test:controller-microphone`, `test:controller-microphone:browser`.
- Warmup prompt library -> `data/audience-warmup-prompts.js`; selection/timers -> `lib/audienceWarmup.js`; UI -> `components/AudienceWarmupController.js`.
- Weekly warmup news / third question -> `lib/audienceWarmupCurrentAffairsStore.js`, `lib/audienceWarmupCurrentAffairs.js`, `data/audience-warmup-current-affairs.json`; operation -> `docs/AQUECIMENTO_ATUALIDADES.md`.
- Warmup mini games -> `data/audience-warmup-minigames.js`; configured duration/rules and timer share `audienceWarmupMinigameDuration` / `audienceWarmupMinigameRules` in `lib/audienceWarmup.js`; publication -> `lib/showState.js`; UI -> `components/AudienceWarmupController.js`. Rules skip repeated names; selected time edits reannounce duration only. Closing: FIM → game comment → AQUECIMENTO CONCLUÍDO. Briefing: **ENCERRAR AQUECIMENTO → SORTEIO DO MINI GAME**. Starts/resumes: 650ms whistle + 1s pause before full countdown; pausing cancels music. Public timers show numbers only.
- Participant selection -> `app/api/scene-zero/route.js` -> `lib/participants.js` -> `lib/showState.js`.
- Suitcase order/content -> `lib/scene-zero/suitcaseGame.js`; route orchestration -> `app/api/scene-zero/route.js`; public state -> `lib/scene-zero/state.js`.
- Hangman -> `lib/scene-zero/suitcaseHangman.js` and `data/scene-zero-hangman-words.js`.
- Physical challenge -> `data/scene-zero-physical-challenges.js` and `data/scene-zero-gincanas.js`.
- Morel ending -> `data/scene-zero-morel.js` -> suitcase handlers in `app/api/scene-zero/route.js`.
- Older general suitcase mode -> `lib/suitcases/SuitcaseDirector.js`; do not confuse it with the current Scene Zero 2 -> 1 -> 3 orchestration.

## Scene and media surfaces

- Intros 1–5 -> `docs/INTRO_GAME.md`; v5 -> `lib/intro-game/script-5.js`; lava -> `docs/LAVA_LAMPS.md`.
- Scene controller menu/grouping -> `lib/controllerSurfaces.js` -> `components/ControllerSurface.js`.
- Editable cue definitions/persistence/uploads -> `lib/controllerCueConfig.js` -> `app/api/controller-cues/route.js`.
- Editable cue private UI -> `components/EditableCueController.js`.
- Generic public cue playback -> `components/SceneProjectionPage.js` -> `components/PublicSceneStage.js`.
- Per-scene audio graph/effects -> `lib/sceneAudioGraph.js` and `components/SceneAudioEffectsControls.js`.
- Private shared robot-audio receiver/unlock/test/reconnect -> `components/ControllerAudioOutput.js`, mounted by `ControllerSurface.js`; global gain -> `RobotSoundEngine.setGlobalVolume`; three-window intercepted audit -> `test:controller-audio:browser`.
- Private scene notes -> `components/SceneNotes.js` -> `app/api/scene-notes/route.js` -> `lib/sceneNotes.js` and `data/scene-notes.json`.

## Specific scenes

- Queda Aviao -> `app/queda-aviao-controller/QuedaAviaoController.js`, `app/queda-aviao/QuedaAviaoPlayer.js`, `lib/queda-aviao/state.js`.
- Forca G -> `components/ForcaGSamplerController.js`, `components/ForcaGSamplerStage.js`, `lib/forca-g-sampler/`, `assets/sampler-forca-g/manifest.json`.
- Baralho Morbido -> `app/baralho-morbido-controller/BaralhoMorbidoController.js`, `app/baralho-morbido/BaralhoMorbidoDisplay.js`, `lib/baralho-morbido/`.
- Transicao/Tea/Piloto -> matching page in `app/` -> `components/EditableCueController.js` and `components/PublicSceneStage.js`.
- Tecnologia x Floresta -> `app/tecnologia-floresta/` and controller config in `lib/controllerCueConfig.js`.

## Cross-cutting effects

- Glitch -> `lib/glitch/state.js` -> `app/api/glitch/route.js` -> `components/PublicGlitchLayer.js` / `components/GlitchOverlay.js`.
- Robot sound and shared microphone sensitivity -> `lib/robot-sound/RobotSoundEngine.js`, `lib/robot-sound/state.js`, `components/RobotSoundControls.js`; the Scene Zero meter applies sensitivity in `components/SceneZeroController.js`; dedicated private route -> `app/sound-control/page.js` / `components/SoundControlPanel.js`.
- Global volume -> `lib/globalVolume.js` -> `app/api/global-volume/route.js` -> media stages/controllers; private floating control -> `components/ControllerGlobalVolume.js` (50% scale; drag the title with mouse/touch or move it with arrow keys).
- Blackout -> `lib/displayBlackout.js` -> `components/DisplayBlackout.js` -> public surfaces.
- Instagram -> `lib/instagram/InstagramController.js`; embedded UI -> `components/InstagramBrowserPanel.js`; server endpoints -> `app/api/instagram/`.
- External-navigation safety -> `lib/externalNavigationGuard.js` and calls in `lib/showState.js`.

## Tarô / Treinamento

- Tarô Final -> `app/taro-final/`, `components/tarot/TarotFinalControls.js`; profile/coverage -> `lib/tarot/final-settings.js`; integral PDF/plan/prompt -> `final-source.js`, `final-reading.js`; controller/service. Guide: `docs/TARO_FINAL.md`.

- Saved readings/images -> `lib/tarot/reading-memory.js`, `/api/tarot/readings`; accepted response -> `controller.js` / `lib/showState.js`; retrieval -> `lib/showMemory.js`; archive -> `components/TarotReadingArchive.js`, `TarotReadingScene.js`. Guide/checks: `docs/TAROT_REFERENCIAS.md`.

- Post-demo -> `components/PostDemo.js`, `lib/postDemo.js`, `/api/post-demo`; screens `/pos-demo/controle`, `/pos-demo`. Opening/audio -> `lib/post-demo/`; layout -> `components/PostDemoLayoutFrame.js`, `lib/post-demo/layout.js`; cloud -> `components/PostDemoPointCloud.js`, `PostDemoPointCloudControls.js`, `lib/post-demo/`. Guides/tests: `docs/POST_DEMO_POINT_CLOUD.md`, `docs/POS_DEMO.md`.

- Public camera/annotations/speech and one-shot **INTERPRETAR** question -> `app/treinamento/page.js` -> `components/tarot/TarotTraining.js` / `useTarotCamera.js`.
- Private operation/catalogue/anchors -> `app/treinamento/controle/page.js` -> `components/tarot/TarotControls.js` / `TarotCatalogEditor.js` (TARÔ navigation).
- Faces/fusion preparation -> `components/tarot/TarotHallucinationControls.js`, `public/tarot-face.worker.js`, `lib/tarot/face-store.js`, `/api/tarot/faces/`; permanent templates -> `assets/tarot/face-templates.json`.
- Hallucination clock, per-card random draw, filters/readiness, gates, manual priority/presets -> `lib/tarot/hallucination.js`, `controller.js`; shared live/preview renderer -> `components/tarot/TarotEffects.js`; usage/limits -> `docs/TAROT_ALUCINACAO.md`.
- Session, cancellation and autonomy -> `lib/showState.js` -> `lib/tarot/controller.js`, `state.js`, `service.js`; existing SSE/conversation are reused.
- Main speech isolation / pre-boot cursor -> `lib/publicText.js` (`isMainProjectionMessage`), `lib/showState.js` (`addMessage`), `components/Chat.js`; tarot stays in shared history, outside Principal typing/audio.
- Cinematic focus/progressive reveal -> `components/tarot/TarotCameraFocus.js`, `TarotTraining.js`, `lib/tarot/geometry.js`; stable automatic analysis -> `recognition.js` / `useTarotCamera.js`; Matrix -> `TarotMatrix.js`.
- Six readings / 22 backs / geometric choice / removal / reveal / closing -> `lib/tarot/floor.js`, `controller.js`, `app/api/tarot/back/`; real back reference -> `assets/tarot/carta-fundo.jpeg`.
- Local image matching/flow -> `public/tarot-tracker.worker.js`, vendored OpenCV; catalogue -> `assets/tarot`, `lib/tarot/catalog.js`, `app/api/tarot/`.
- Associative references/BM25/cache -> `lib/tarot/references.js`, `reference-settings.js`, `lib/knowledge-retrieval.js`; private previews -> `components/tarot/TarotReferenceControls.js`, `/api/tarot/references`; prompt -> `service.js`, `lib/openai.js`; corpus -> `assets/tarot/CAIXA_PRETA_REFERENCIAS_TARO.md`. Scope/checks: `docs/TAROT_REFERENCIAS.md`.
- Research, costs, preparation, physical-validation limits -> `docs/TAROT_TREINAMENTO.md`, per-card review -> `docs/TAROT_CATALOGO_VISUAL.md`; checks -> `scripts/tarot-*-test.js`.

## Validation

- Available commands and discovered checks -> `docs/brain/INVENTORY.md` (read only the relevant section).
- Cheap project checks -> `package.json` scripts.
- Browser checks -> matching `scripts/*-browser-test.js`; these usually require `npm run dev` already running on port 3000.
- Reliability unit/scenario checks -> `scripts/show-reliability-test.js` and `scripts/show-reliability-scenario.js`.
