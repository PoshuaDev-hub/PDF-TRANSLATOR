import fitz  # PyMuPDF
from deep_translator import GoogleTranslator
import time
import io

def count_total_blocks(doc):
    total = 0
    for page in doc:
        blocks = page.get_text("blocks")
        for b in blocks:
            if b[6] == 0: # El tipo 0 significa que es un bloque de texto
                clean_text = b[4].strip()
                if clean_text and not clean_text.isdigit() and len(clean_text) >= 2:
                    total += 1
    return total

def translate_pdf(file_bytes: bytes, source_lang: str, target_lang: str, progress_callback=None) -> bytes:
    # Inicializar el traductor
    translator = GoogleTranslator(source=source_lang, target=target_lang)
    
    # Abrir el PDF desde la memoria (bytes)
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    
    # Calcular el total de bloques a traducir para la barra de progreso
    total_blocks = count_total_blocks(doc)
    processed_blocks = 0
    
    if progress_callback:
        if total_blocks == 0:
            progress_callback(100, 0) # Ya está terminado o no hay texto
        else:
            progress_callback(0, total_blocks) # Estimación inicial de tiempo
        
    for page in doc:
        blocks = page.get_text("blocks")
        
        # Ordenar bloques verticalmente y luego horizontalmente para lectura lógica
        blocks.sort(key=lambda b: (b[1], b[0]))
        
        for b in blocks:
            # b = (x0, y0, x1, y1, "text", block_no, block_type)
            x0, y0, x1, y1, text, block_no, block_type = b
            rect = fitz.Rect(x0, y0, x1, y1)
            
            # Tipo 0 = Bloque de texto
            if block_type == 0:
                clean_text = text.strip()
                if not clean_text or clean_text.isdigit() or len(clean_text) < 2:
                    continue # Ignorar bloques vacíos o puramente numéricos pequeños
                
                try:
                    # Traducir texto
                    translated_text = translator.translate(clean_text)
                    
                    # Añadir retraso para evitar bloqueos por límite de peticiones (rate limit)
                    time.sleep(1.0) # 1 segundo de espera entre bloques
                    
                    # Actualizar progreso
                    processed_blocks += 1
                    if progress_callback:
                        progress_callback(processed_blocks, total_blocks)
                        
                    # 1. Borrar texto original dibujando un rectángulo blanco de fondo
                    page.draw_rect(rect, color=(1, 1, 1), fill=(1, 1, 1))
                    
                    # 2. Insertar texto traducido dinámicamente
                    # Intentar que el texto encaje bajando el tamaño de fuente si es necesario
                    fs = 11 # Tamaño de letra base
                    rc = -1
                    padded_rect = rect + (-2, -2, 2, 2) # Agregar pequeño margen por si acaso
                    
                    for _ in range(7): # Probar tamaños desde 11 hasta 5
                        rc = page.insert_textbox(
                            padded_rect, 
                            translated_text, 
                            fontsize=fs,
                            fontname="helv",
                            color=(0, 0, 0),
                            align=0 # Alineación a la izquierda
                        )
                        if rc >= 0:
                            break # ¡Éxito, el texto cupo en la caja!
                        fs -= 1
                        
                    if rc < 0:
                        # Plan de respaldo: si todavía no entra en la caja de forma nativa, expandimos 
                        # considerablemente la caja hacia abajo para que el texto se envuelva y respete los márgenes.
                        tall_rect = fitz.Rect(padded_rect.x0, padded_rect.y0, padded_rect.x1, padded_rect.y1 + 150)
                        page.insert_textbox(tall_rect, translated_text, fontsize=8, fontname="helv", color=(0,0,0), align=0)
                except Exception as e:
                    print(f"Error translating chunk: {e}")
                    # Aún si hay error en un bloque, contamos el progreso para no estancar la barra
                    processed_blocks += 1
                    if progress_callback:
                        progress_callback(processed_blocks, total_blocks)
                    pass
            
            # Tipo 1 = Bloque de Imagen (Para futura implementación OCR)
            elif block_type == 1:
                pass

    # Guardar documento en estructura de bytes en memoria para retornar
    out_pdf = io.BytesIO()
    doc.save(out_pdf)
    doc.close()
    
    return out_pdf.getvalue()
