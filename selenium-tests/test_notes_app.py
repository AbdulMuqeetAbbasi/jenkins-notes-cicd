import os
import time
import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.options import Options

APP_URL = os.environ.get("APP_URL", "http://notes-app:3000")


@pytest.fixture
def driver():
    options = Options()
    options.add_argument("--headless=new")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.binary_location = os.environ.get("CHROME_BIN", "/usr/bin/chromium")
    d = webdriver.Chrome(options=options)
    yield d
    d.quit()


def test_home_page_loads(driver):
    """Test 1: the page is served and shows the expected title and heading."""
    driver.get(APP_URL)
    assert driver.title == "Student Notes"
    assert driver.find_element(By.ID, "heading").text == "Student Notes"


def test_add_note_is_stored_in_database(driver):
    """Test 2: submit a note through the form; it must be persisted in MongoDB
    and be displayed again after the redirect (proves app <-> DB connectivity)."""
    title = "selenium-note-%d" % int(time.time())
    driver.get(APP_URL)
    driver.find_element(By.ID, "title").send_keys(title)
    driver.find_element(By.ID, "body").send_keys("created by Selenium")
    driver.find_element(By.ID, "submit").click()

    notes = driver.find_element(By.ID, "notes").text
    assert title in notes
    # reload to prove it was read back from the database, not just echoed
    driver.get(APP_URL)
    assert title in driver.find_element(By.ID, "notes").text
