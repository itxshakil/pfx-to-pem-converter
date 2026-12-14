<?php
/**
 * Android's share sheet posts the shared .pfx here. sw.js answers that request on
 * the device, so this only runs if no service worker is in control. The file is
 * discarded (PHP removes uploads when the request ends) and the home page asks
 * for it again.
 */
header('Location: /?shared=1', true, 303);
