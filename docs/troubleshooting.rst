Troubleshooting
===============

The map list shows an older date
--------------------------------

**GitHub is unavailable. Showing saved maps.** means the site is using a
stored list of download links. Check your internet connection and reload
the page. The files themselves still come from GitHub.

The calendar has grey days
--------------------------

Wait for the calendar to finish loading. If **Retry loading dates**
appears, select it. Days that remain grey after loading have no available
map release. Choose a blue date instead.

I cannot find a country or region
----------------------------------

Clear the search field and choose **All continents**. Try the English
name, such as **Germany** or **Bavaria**. If the region is still missing,
select **Latest** or try a different date.

The download did not start
--------------------------

Check the browser's download list. If the country opened a list of
regions, select one of the rows to start the transfer. If the transfer
failed, check the available storage and try again. You can also open the
`GitHub releases page <https://github.com/navit-gps/gh-actions-mapserver/releases>`_
and look for the file under the chosen date.

Navit does not display the map
------------------------------

Check that the download finished and that the file is on the device
running Navit. Compare the full path in ``navit.xml`` with the actual
filename, including the date. Check that the mapset and the map are both
enabled, then restart Navit and zoom in within the downloaded region.
