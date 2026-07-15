/* =========================================================
   quiz.js  -  Controlador compartido de cuestionarios
   - Permite seleccionar UNA SOLA respuesta por pregunta.
   - Al responder se bloquea la pregunta.
   - Muestra SIEMPRE la respuesta correcta (aunque falle).
   - Las opciones de respuesta se randomizan en cada carga.
   Depende de una variable global `quizData` definida en
   cada archivo HTML (parte1.html, parte2.html, ...).
   Cada elemento: { q, options:[...], correct, retro }
   ========================================================= */

(function () {
    "use strict";

    var aciertos = {};   // registro de respuestas: index -> true/false
    
    // Obtener el nombre del cuestionario desde la URL
    function getQuizName() {
        const path = window.location.pathname;
        const filename = path.split('/').pop().replace('.html', '');
        return filename;
    }

    function shuffleArray(array) {
        const shuffled = array.slice();
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    // Función de texto a voz
    function speakText(text, callback) {
        if ('speechSynthesis' in window) {
            // Cancelar cualquier speech en curso
            window.speechSynthesis.cancel();
            
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'es-ES';
            utterance.rate = 1.3; // Velocidad más rápida
            utterance.pitch = 1;
            utterance.volume = 1;
            
            if (callback) {
                utterance.onend = callback;
            }
            
            window.speechSynthesis.speak(utterance);
        } else {
            console.warn('Web Speech API no soportada en este navegador');
            if (callback) callback();
        }
    }

    function renderQuiz() {
        const container = document.getElementById("quiz-container");
        if (!container) return;
        if (!Array.isArray(window.quizData) || window.quizData.length === 0) {
            container.innerHTML = "<p style='color:#fff'>No hay preguntas disponibles.</p>";
            return;
        }

        // Límite gratuito: solo se muestran las primeras 10 preguntas
        const LIMITE_GRATIS = 10;
        const visibleCount = Math.min(window.quizData.length, LIMITE_GRATIS);

        for (let index = 0; index < visibleCount; index++) {
            const item = window.quizData[index];
            const card = document.createElement("div");
            card.className = "question-card";

            const qText = document.createElement("div");
            qText.className = "question-text";
            qText.innerHTML = "<strong>" + item.q + "</strong>";
            card.appendChild(qText);

            const list = document.createElement("ul");
            list.className = "options-list";

            // Randomizar opciones y rastrear la nueva posición de la respuesta correcta
            const originalOptions = item.options.slice();
            const correctAnswer = originalOptions[item.correct];
            const shuffledOptions = shuffleArray(originalOptions);
            const newCorrectIndex = shuffledOptions.indexOf(correctAnswer);
            
            // Crear una copia del item con las opciones randomizadas y nuevos incisos
            const incisos = ["a", "b", "c"];
            const randomizedOptions = shuffledOptions.map(function(opt, idx) {
                // Remover el inciso original si existe (a), b), c), A), B), C))
                const textoSinInciso = opt.replace(/^[a-cA-C]\)\s*/, '');
                return incisos[idx] + ") " + textoSinInciso;
            });
            
            const randomizedItem = {
                q: item.q,
                options: randomizedOptions,
                correct: newCorrectIndex,
                retro: item.retro
            };

            randomizedOptions.forEach(function (opt, idx) {
                const li = document.createElement("li");
                li.className = "option";
                li.innerText = opt;
                li.addEventListener("click", function () {
                    responder(list, li, idx, randomizedItem, index);
                });
                list.appendChild(li);
            });

            card.appendChild(list);

            const fb = document.createElement("div");
            fb.id = "fb-" + index;
            fb.className = "feedback";
            card.appendChild(fb);

            container.appendChild(card);
        }

        // Si el usuario ya desbloqueó PREMIUM, mostramos todo el cuestionario
        const desbloqueado = (function () {
            try { return localStorage.getItem("premiumUnlocked") === "1"; }
            catch (e) { return false; }
        })();

        if (desbloqueado) {
            // Render completo sin límite, continuando desde la pregunta 11
            for (let index = LIMITE_GRATIS; index < window.quizData.length; index++) {
                const item = window.quizData[index];
                const card = document.createElement("div");
                card.className = "question-card";
                const qText = document.createElement("div");
                qText.className = "question-text";
                qText.innerHTML = "<strong>" + item.q + "</strong>";
                card.appendChild(qText);
                const list = document.createElement("ul");
                list.className = "options-list";
                
                // Randomizar opciones y rastrear la nueva posición de la respuesta correcta
                const originalOptions = item.options.slice();
                const correctAnswer = originalOptions[item.correct];
                const shuffledOptions = shuffleArray(originalOptions);
                const newCorrectIndex = shuffledOptions.indexOf(correctAnswer);
                
                // Crear una copia del item con las opciones randomizadas y nuevos incisos
                const incisos = ["a", "b", "c"];
                const randomizedOptions = shuffledOptions.map(function(opt, idx) {
                    // Remover el inciso original si existe (a), b), c), A), B), C))
                    const textoSinInciso = opt.replace(/^[a-cA-C]\)\s*/, '');
                    return incisos[idx] + ") " + textoSinInciso;
                });
                
                const randomizedItem = {
                    q: item.q,
                    options: randomizedOptions,
                    correct: newCorrectIndex,
                    retro: item.retro
                };

                randomizedOptions.forEach(function (opt, idx) {
                    const li = document.createElement("li");
                    li.className = "option";
                    li.innerText = opt;
                    li.addEventListener("click", function () {
                        responder(list, li, idx, randomizedItem, index);
                    });
                    list.appendChild(li);
                });
                card.appendChild(list);
                const fb = document.createElement("div");
                fb.id = "fb-" + index;
                fb.className = "feedback";
                card.appendChild(fb);
                container.appendChild(card);
            }
        } else if (window.quizData.length > LIMITE_GRATIS) {
            const lock = document.createElement("div");
            lock.className = "premium-lock";
            lock.innerHTML =
                "<h3>SOLICITA TU ACCESO PREMIUN</h3>" +
                "<p>Has explorado tus " + LIMITE_GRATIS + " preguntas gratis de este cuestionario.</p>" +
                "<div class='code-box'>" +
                "<input type='text' id='codeInput' maxlength='4' placeholder='Código (4 caracteres)' autocomplete='off'>" +
                "<button type='button' id='codeBtn'>Desbloquear</button>" +
                "<div id='codeMsg' class='code-msg'></div>" +
                "</div>" +
                "<a class=\"modal-wa\" href=\"https://wa.link/kmeemk\" target=\"_blank\" rel=\"noopener\">Solicitar código por WhatsApp</a>";
            container.appendChild(lock);

            const input = document.getElementById("codeInput");
            const btn = document.getElementById("codeBtn");
            const msg = document.getElementById("codeMsg");

            function intentar() {
                const val = (input.value || "").trim().toUpperCase();
                const lista = window.PREMIUM_CODES || [];
                if (val.length === 4 && lista.indexOf(val) !== -1) {
                    try { localStorage.setItem("premiumUnlocked", "1"); } catch (e) {}
                    location.reload();
                } else {
                    msg.textContent = "Código no válido. Solicítalo por WhatsApp.";
                    msg.style.color = "#dc3545";
                }
            }
            btn.addEventListener("click", intentar);
            input.addEventListener("keydown", function (e) {
                if (e.key === "Enter") intentar();
            });
        }

        // Pie de cuestionario: botón Finalizar (muestra % de aciertos), Inicio y Audio
        const footer = document.createElement("div");
        footer.className = "quiz-footer flotante";
        footer.innerHTML =
            "<button type='button' id='finalizarBtn'>Finalizar</button>" +
            "<button type='button' id='audioControlBtn' class='audio-btn audio-control-btn'>🔊 Escuchar Cuestionario</button>" +
            "<a href='index.html' class='inicio-btn'>&larr; Inicio</a>" +
            "<div id='resultadoFinal' class='resultado-final'></div>";
        container.appendChild(footer);

        document.body.style.paddingBottom = "80px";

        const fBtn = document.getElementById("finalizarBtn");
        const rFinal = document.getElementById("resultadoFinal");
        const audioBtn = document.getElementById("audioControlBtn");
        
        let preguntaActual = 0;
        let reproduciendo = false;
        let pausado = false;
        
        function leerPregunta(index) {
            const totalPreguntas = window.quizData.length;
            
            if (index >= totalPreguntas || !reproduciendo) {
                reproduciendo = false;
                pausado = false;
                audioBtn.innerHTML = "🔊 Escuchar Cuestionario";
                // Limpiar todos los resaltados
                const cards = document.querySelectorAll('.question-card');
                cards.forEach(function(card) {
                    card.style.borderLeftWidth = '6px';
                    const opciones = card.querySelectorAll('.option');
                    opciones.forEach(function(opt) {
                        opt.classList.remove('show-correct');
                    });
                });
                return;
            }
            
            const item = window.quizData[index];
            
            // Limpiar la pregunta removiendo referencias al libro si las tuviera
            const preguntaLimpia = item.q.replace(/Libro:[^.]*\.\s*/gi, '');
            
            // Obtener la respuesta correcta SIN randomizar (del dato original)
            const respuestaCorrecta = item.options[item.correct].replace(/^[a-cA-C]\)\s*/, '');
            
            // Resaltar la pregunta actual visualmente
            const cards = document.querySelectorAll('.question-card');
            cards.forEach(function(card, idx) {
                if (idx === index) {
                    card.style.borderLeftWidth = '8px';
                    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                } else {
                    card.style.borderLeftWidth = '6px';
                }
            });
            
            // Leer la pregunta
            speakText(preguntaLimpia, function() {
                // Esperar 1 segundo y luego mostrar y leer la respuesta correcta
                setTimeout(function() {
                    if (!reproduciendo) return;
                    
                    // Mostrar la respuesta correcta visualmente
                    const fb = document.getElementById("fb-" + index);
                    if (fb) {
                        const retroLimpia = (item.retro || "").replace(/Libro:[^.]*\.\s*/gi, '');
                        
                        fb.style.display = "block";
                        fb.className = "feedback correct";
                        fb.innerHTML = "<strong>Respuesta correcta: " + respuestaCorrecta + "</strong><br>" + retroLimpia;
                        
                        // Resaltar la opción correcta comparando el texto completo
                        const todasOpciones = cards[index].querySelectorAll('.option');
                        let encontrada = false;
                        todasOpciones.forEach(function(opt) {
                            // Remover el inciso (a), b), c)) para comparar
                            const textoOpcion = opt.textContent.replace(/^[a-cA-C]\)\s*/, '').trim();
                            const textoRespuesta = respuestaCorrecta.trim();
                            
                            // Comparar y resaltar solo la primera coincidencia exacta
                            if (!encontrada && textoOpcion === textoRespuesta) {
                                opt.classList.add('show-correct');
                                encontrada = true;
                            }
                        });
                    }
                    
                    // Leer la respuesta correcta
                    speakText("Respuesta correcta: " + respuestaCorrecta, function() {
                        // Pasar a la siguiente pregunta después de 2 segundos
                        setTimeout(function() {
                            if (reproduciendo && !pausado) {
                                // Limpiar resaltados antes de pasar a la siguiente
                                if (cards[index]) {
                                    cards[index].style.borderLeftWidth = '6px';
                                    const todasOpciones = cards[index].querySelectorAll('.option');
                                    todasOpciones.forEach(function(opt) {
                                        opt.classList.remove('show-correct');
                                    });
                                }
                                leerPregunta(index + 1);
                            }
                        }, 2000);
                    });
                }, 1000);
            });
        }
        
        audioBtn.addEventListener("click", function() {
            if (reproduciendo) {
                // Si está reproduciendo, pausar
                window.speechSynthesis.pause();
                reproduciendo = false;
                pausado = true;
                audioBtn.innerHTML = "▶️ Continuar";
                return;
            }
            
            if (pausado) {
                // Si estaba pausado, continuar
                window.speechSynthesis.resume();
                reproduciendo = true;
                pausado = false;
                audioBtn.innerHTML = "⏸️ Pausar";
                return;
            }
            
            // Iniciar reproducción desde el principio
            reproduciendo = true;
            pausado = false;
            audioBtn.innerHTML = "⏸️ Pausar";
            
            // Iniciar desde la primera pregunta
            preguntaActual = 0;
            leerPregunta(0);
        });
        
        fBtn.addEventListener("click", function () {
            // Detener audio si está reproduciendo
            window.speechSynthesis.cancel();
            reproduciendo = false;
            
            let respondidas = 0, correctas = 0;
            for (const k in aciertos) {
                respondidas++;
                if (aciertos[k]) correctas++;
            }
            const pct = respondidas ? Math.round((correctas / respondidas) * 100) : 0;
            rFinal.style.display = "block";
            rFinal.innerHTML = "Acertaste " + correctas + " de " + respondidas +
                " pregunta(s) respondida(s) &mdash; " + pct + "% de aciertos";
            rFinal.scrollIntoView({ behavior: "smooth", block: "center" });
        });

    }

    function responder(list, liSeleccionado, idxElegido, item, index) {
        const todas = list.querySelectorAll(".option");
        todas.forEach(function (l) {
            l.classList.add("disabled");
        });

        const fb = document.getElementById("fb-" + index);
        fb.style.display = "block";

        let textoParaLeer = "";
        
        if (idxElegido === item.correct) {
            liSeleccionado.classList.add("selected-correct");
            fb.className = "feedback correct";
            fb.innerHTML = "<strong>&iexcl;Correcto!</strong> " + (item.retro || "");
            // Limpiar texto de retroalimentación removiendo referencias al libro
            const retroLimpia = (item.retro || "").replace(/Libro:[^.]*\.\s*/gi, '');
            textoParaLeer = "Correcto. " + retroLimpia;
        } else {
            liSeleccionado.classList.add("selected-incorrect");
            todas[item.correct].classList.add("show-correct");
            fb.className = "feedback incorrect";
            fb.innerHTML =
                "<strong>&iexcl;Incorrecto!</strong> La respuesta correcta es: <em>" +
                item.options[item.correct] +
                "</em>.<br>" +
                (item.retro ? "<br>" + item.retro : "");
            // Limpiar texto de retroalimentación removiendo referencias al libro
            const retroLimpia = (item.retro || "").replace(/Libro:[^.]*\.\s*/gi, '');
            textoParaLeer = "Incorrecto. La respuesta correcta es: " + item.options[item.correct].replace(/^[a-cA-C]\)\s*/, '') + ". " + retroLimpia;
        }

        aciertos[index] = (idxElegido === item.correct);
        
        // Añadir botón de audio para escuchar la retroalimentación
        const audioFeedbackBtn = document.createElement("button");
        audioFeedbackBtn.className = "audio-btn feedback-audio-btn";
        audioFeedbackBtn.innerHTML = "🔊 Escuchar retroalimentación";
        audioFeedbackBtn.type = "button";
        audioFeedbackBtn.addEventListener("click", function() {
            speakText(textoParaLeer);
        });
        fb.appendChild(audioFeedbackBtn);
        
        // Verificar si se completaron todas las preguntas visibles
        const totalPreguntas = Math.min(window.quizData.length, LIMITE_GRATIS);
        const respondidas = Object.keys(aciertos).length;
        
        if (respondidas === totalPreguntas) {
            // Marcar como completado en localStorage
            const quizName = getQuizName();
            try {
                localStorage.setItem("quizCompletado_" + quizName, "1");
            } catch (e) {}
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", function () {
            renderQuiz();
        });
    } else {
        renderQuiz();
    }
})();