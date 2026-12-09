(() => {
  'use strict';

  const search = document.getElementById('placeSearch');
  const locate = document.getElementById('placeLocate');
  const mapsLink = document.getElementById('placeMapsSearch');
  const status = document.getElementById('placeStatus');
  const mapStatus = document.getElementById('placeMapStatus');
  const mapElement = document.getElementById('placeMap');
  const placeFinder = document.getElementById('placeFinder');
  const autocomplete = document.getElementById('placeAutocomplete');
  const placeResult = document.getElementById('placeResult');
  const placeIdValue = document.getElementById('placeIdValue');
  const reviewUrl = document.getElementById('reviewUrl');
  let map;
  let mapsLoadStarted = false;

  function setStatus(message) { mapStatus.textContent = message; }

  async function initPlaceFinder() {
    try {
      const [{ InfoWindow }, { AdvancedMarkerElement }] = await Promise.all([
        google.maps.importLibrary('maps'),
        google.maps.importLibrary('marker'),
        google.maps.importLibrary('places'),
      ]);
      map = mapElement.innerMap;
      map.setOptions({ clickableIcons: false, mapTypeControl: false, streetViewControl: false });
      map.addListener('bounds_changed', () => {
        const bounds = map.getBounds();
        if (bounds) autocomplete.locationBias = bounds;
      });

      const infoWindow = new InfoWindow({ content: document.getElementById('infowindow-content') });
      const marker = new AdvancedMarkerElement({ map, collisionBehavior: 'REQUIRED_AND_HIDES_OPTIONAL', gmpClickable: true });
      marker.addEventListener('gmp-click', () => infoWindow.open(map, marker));

      autocomplete.addEventListener('gmp-select', async ({ placePrediction }) => {
        infoWindow.close();
        const place = placePrediction.toPlace();
        const selectedId = place.id || placePrediction.placeId;
        const autoCopy = selectedId && navigator.clipboard?.writeText
          ? navigator.clipboard.writeText(selectedId).then(() => true).catch(() => false)
          : Promise.resolve(false);
        try {
          await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location', 'id', 'googleMapsLinks'] });
          if (!place.location) return setStatus('Google no devolvió la ubicación de este resultado.');
          if (place.viewport) map.fitBounds(place.viewport);
          else { map.setCenter(place.location); map.setZoom(17); }
          marker.position = place.location;
          document.getElementById('place-name').textContent = place.displayName || '';
          document.getElementById('place-id').textContent = place.id || '';
          document.getElementById('place-address').textContent = place.formattedAddress || '';
          placeIdValue.value = place.id || selectedId || '';
          reviewUrl.href = place.googleMapsLinks?.writeAReviewUri
            || `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeIdValue.value)}`;
          reviewUrl.textContent = 'Abrir enlace para reseña';
          placeResult.hidden = false;
          if (!await autoCopy && placeIdValue.value && navigator.clipboard?.writeText) {
            try { await navigator.clipboard.writeText(placeIdValue.value); } catch { /* El botón de copia queda disponible. */ }
          }
          setStatus('Place ID encontrado. Se ha copiado automáticamente si el navegador lo permite; el enlace directo para reseña está debajo del mapa.');
          infoWindow.open(map, marker);
        } catch (error) {
          setStatus('No se pudieron cargar los datos del comercio. Comprueba la clave y las APIs de Google Maps.');
        }
      });
      setStatus('Busca un comercio y selecciónalo para ver su Place ID.');
    } catch (error) {
      setStatus('Google Maps no pudo iniciar. Comprueba la clave y que Maps JavaScript API y Places API (New) estén habilitadas.');
    }
  }
  window.initPlaceFinder = initPlaceFinder;

  async function copyText(value, successMessage) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(successMessage);
    } catch {
      setStatus('El navegador bloqueó la copia automática. Selecciona el texto y cópialo manualmente.');
    }
  }
  document.getElementById('copyPlaceId').addEventListener('click', () => copyText(placeIdValue.value, 'Place ID copiado.'));
  document.getElementById('copyReviewUrl').addEventListener('click', () => copyText(reviewUrl.href, 'Enlace de reseña copiado.'));

  locate.addEventListener('click', () => {
    if (!navigator.geolocation) {
      status.textContent = 'La ubicación requiere HTTPS y permiso del navegador. También puedes buscar por nombre y ciudad.';
      return;
    }
    locate.disabled = true;
    status.textContent = 'Buscando tu ubicación…';
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const position = { lat: coords.latitude, lng: coords.longitude };
      if (map) { map.setCenter(position); map.setZoom(15); autocomplete.locationBias = map.getBounds(); }
      const business = search.value.trim() || 'comercios';
      mapsLink.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${business} cerca de ${position.lat},${position.lng}`)}`;
      mapsLink.hidden = false;
      status.textContent = 'Mapa centrado en tu ubicación. Ahora busca el comercio en el cuadro de Google para ver su Place ID.';
      locate.disabled = false;
    }, (error) => {
      const messages = { 1: 'No se concedió permiso de ubicación. Permítelo en el navegador o busca por nombre y ciudad.', 2: 'No se pudo determinar tu ubicación. Comprueba el GPS o busca por nombre y ciudad.', 3: 'La ubicación tardó demasiado. Inténtalo otra vez o busca por nombre y ciudad.' };
      status.textContent = messages[error.code] || 'No se pudo obtener la ubicación.';
      locate.disabled = false;
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });

  placeFinder.addEventListener('toggle', () => {
    if (!placeFinder.open || mapsLoadStarted) return;
    mapsLoadStarted = true;
    fetch('/api/maps-config')
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then(({ key }) => {
        if (!key) throw new Error('Missing API key');
        const script = document.createElement('script');
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&callback=initPlaceFinder&v=weekly`;
        script.async = true;
        script.onerror = () => setStatus('Google Maps no pudo cargar. Comprueba la clave de API o el bloqueador de contenido del navegador.');
        document.head.appendChild(script);
      })
      .catch(() => setStatus('Falta configurar GOOGLE_MAPS_API_KEY para activar el mapa y la búsqueda de Place ID.'));
  });
})();
