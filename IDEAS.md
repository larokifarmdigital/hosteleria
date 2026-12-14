# Ideas para aprovechar el backoffice, las webs y las tarjetas NFC

Todo lo que ya existe (carta, horarios, espacios, fotos, agenda, idiomas y un dominio propio por local) se puede llevar al local con una tarjeta o pegatina NFC (y un QR al lado para los móviles sin NFC). Ordenado de más fácil a más complejo.

## 1. Carta en la mesa (en marcha)

Una pegatina o tarjeta NFC en cada mesa abre la carta del local en su propia web, en el idioma del cliente.

- Ejemplo: `https://barelroure.com/carta` (carta de un local con un solo espacio); `https://<dominio>/cafe/carta` (carta de un espacio concreto si el local tiene varios); `/en/carta` para la versión en inglés.
- Cuando el local cambia un precio o un plato en el backoffice y pulsa «Publicar», la tarjeta ya enseña la carta nueva: no hay que reimprimir nada.
- Más adelante: `?mesa=12` en la URL para contar cuántas veces se abre la carta por mesa y por local.

## 2. Tarjeta «Déjanos tu reseña»

Tarjeta NFC en la barra o junto a la cuenta que abre directamente la ventana de reseña de Google del local.

- Ejemplo: una tarjeta en la bandeja de la cuenta con «¿Te ha gustado? Acércala aquí».
- Desarrollo: casi nada; el enlace de reseña sale del identificador de Google del local. Se puede guardar en la ficha del backoffice para generarlo solo.

## 3. Opinión privada antes de Google

La tarjeta abre una página corta de la web del local: «¿Qué tal ha ido?». Con 4–5 estrellas, ofrece dejar la reseña en Google; con 1–3, el comentario llega al local por el backoffice (y no a Google).

- Ejemplo: «La sopa llegó fría» llega al encargado esa misma noche, en vez de quedarse como reseña pública.
- Desarrollo: tabla de opiniones por restaurante, página en cada web y aviso en el backoffice.

## 4. WiFi del local

Pegatina NFC que conecta el móvil al WiFi de clientes sin escribir la contraseña.

- Ejemplo: en la mesa, junto a la carta: «WiFi: acerca el móvil».
- Desarrollo: ninguno en el backoffice; se graba el registro WiFi en la etiqueta.

## 5. Fichajes del personal

Registro de entrada, pausas y salida de cada trabajador con su tarjeta NFC en un terminal fijo del local (registro horario obligatorio en España). Plan detallado aparte.

- Ejemplo: Ana acerca su tarjeta a las 9:02 y el terminal dice «Hola, Ana · Entrada».
- En el backoffice: quién está dentro ahora, horas por persona e informe mensual para la gestoría.

## 6. Cuadrante de turnos

Planificar los turnos de cada local a partir de los horarios de los espacios que ya están en el backoffice, y compararlos con los fichajes.

- Ejemplo: «Viernes: previstas 64 h en sala, fichadas 71 h» o «Marc no ha fichado y su turno empezaba a las 12:00».

## 7. Vacaciones y ausencias

Pedir y aprobar vacaciones, bajas y permisos dentro del mismo panel de Equipo; el cuadrante las tiene en cuenta.

- Ejemplo: el encargado ve en agosto quién está de vacaciones antes de hacer los turnos.

## 8. Reservas guardadas en el backoffice

Hoy el formulario de reserva de las webs envía un correo. Guardarlas en la base de datos permite verlas en una lista por día, confirmarlas o rechazarlas y saber cuántas personas vienen.

- Ejemplo: «Sábado: 14 reservas, 52 personas; 3 sin confirmar».

## 9. Agenda con entrada NFC

Los eventos ya se publican en las webs. Para eventos con aforo: inscripción en la web y comprobación en la puerta con la tarjeta o el móvil.

- Ejemplo: una cata de vinos con 20 plazas; en la puerta se acerca la tarjeta del invitado y se marca como asistente.

## 10. Tarjeta de cliente habitual

Tarjeta NFC de fidelización: un sello por visita y un premio al llegar a N.

- Ejemplo: «Al décimo café, el siguiente es gratis».
- Desarrollo: el más grande de la lista (clientes, sellos, premios, terminal o móvil en la barra). Mejor después de tener los fichajes funcionando, porque reutiliza el mismo terminal.

## 11. Tarjetas de visita NFC

Para gerentes y comerciales del grupo: una página con su nombre, teléfono, WhatsApp y los locales del grupo.

- Ejemplo: el responsable de eventos da su tarjeta a una empresa que quiere organizar una cena.
