const boton = document.getElementById('saludar');
const mensaje = document.getElementById('mensaje');

boton.addEventListener('click', () => {
  mensaje.textContent = 'Hola! JavaScript esta funcionando.';
});
