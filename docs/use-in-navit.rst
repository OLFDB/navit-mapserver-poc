Use the map in Navit
====================

If you manage Navit through ``navit.xml``, follow these steps. The location
of the configuration file depends on your device. See
`Navit's configuration guide <https://navit.readthedocs.io/en/latest/user/configuration/basic.html>`_
for help finding it.

1. Copy the completed ``.bin`` file to a permanent folder on the device
   running Navit.
2. Close Navit and make a backup of your ``navit.xml`` file.
3. Open the configuration file in a text editor. Find the active
   ``<mapset>`` and add a ``<map>`` entry inside it. If you already have
   an entry for the same region, update its file path instead.
4. Replace the example path below with the full path to your own file.

.. code-block:: xml

   <mapset enabled="yes">
     <map type="binfile" enabled="yes" data="/home/alex/maps/europe-germany-bayern-2026-11-12.bin"/>
   </mapset>

If the mapset already exists, use only the inner ``<map>`` line. Keep the
other maps you need.

Save the configuration and restart Navit. Move the map to a location
covered by the file, such as Munich for Bavaria, and zoom in to check
that local roads appear.

To update the map later, download a newer file and change the
``data`` path to match its filename. Check the new map before removing
the previous file.
