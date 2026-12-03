# CampSync · Sistema visual

## Producto y audiencia

Panel operativo privado para asociaciones que facilitan acuerdos de tareas en familias de agricultura familiar campesina. La interfaz debe transmitir calma, claridad y control; nunca usar rankings de personas ni lenguaje que haga parecer aprobada una propuesta sin consentimiento.

## Dirección

- Estilo: dashboard editorial, cálido y funcional; referencias de componentes adaptadas de 21st.dev a una interfaz de baja conectividad.
- Paleta: verde profundo `#173C39` (texto), verde `#0B8067` (acción), azul `#3E70E8` (propuesta), amarillo `#EFC949` (nota), marfil `#F7F8F4` (fondo), blanco `#FFFFFF` (superficie), gris verdoso `#69817B` (secundario).
- Tipografía: sistema local `Inter, system-ui, sans-serif`; no solicita fuentes externas para conservar privacidad y uso sin conexión.
- Espaciado: base 4 px; tarjetas de 12–16 px; páginas de 22–52 px según ancho.
- Bordes: radio 9 px en controles, 13–15 px en paneles, 18 px en diálogos.
- Densidad: moderada, una métrica por tarjeta y mucho espacio para instrucciones breves.

## Movimiento

- Motion para React en entradas y transiciones de estado breves (160–220 ms), sin bucles ni movimiento que comunique aprobación.
- Usar `MotionConfig reducedMotion="user"` y respetar `prefers-reduced-motion`.
- Hover sutil solo en elementos interactivos. La acción principal nunca depende de una animación.

## Componentes

- Paneles de resumen: fondo blanco, borde gris verdoso, encabezado pequeño y estado textual además de color.
- Modales: una tarea por flujo, escapables, con cierre visible, barra de acciones fija al final en móvil.
- Propuestas: etiqueta “Por revisar”; “Confirmado” solo tras guardar respuesta familiar explícita.
- Estado vacío: explicar por qué no hay datos y mostrar siguiente acción; jamás inventar cifras.
- Formularios: pedir código, consentimiento y confirmaciones por separado. Preferencias no obligatorias.
- Guía: impresión en blanco o de una versión confirmada; mostrar relevos, contingencias, fecha y estado del cuidado.

## Accesibilidad y adaptación

- Contraste de texto mínimo WCAG AA, foco visible, etiquetas siempre visibles y controles con área táctil de 40 px o más.
- 320 px mínimo; navegación inferior en móvil y lateral en escritorio.
- Reducir movimiento para quien así lo configure; nunca distinguir estados solo por color.
- Offline: tipografía del sistema, no cargar fuentes, iconos ni activos remotos necesarios.
