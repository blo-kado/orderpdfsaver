Feature: Download purchased PDFs from SendOwl

  Scenario: Inspect the extension before downloading
    Given I opened the toolbar popup
    Then it explains that my current SendOwl session is used
    And it links to the bundled privacy policy

  Scenario: Start a batch on a SendOwl customer account page
    Given I opened the toolbar popup on a signed-in SendOwl customer account page
    When I select Download all PDFs
    Then the extension opens a batch progress tab
    And it uses the original account tab for authenticated order requests

  Scenario: Open the extension on an unsupported page
    Given the active tab is missing or is outside the SendOwl customer account section
    When I select Download all PDFs
    Then the popup asks me to open my SendOwl customer account
    And no batch starts

  Scenario: Download each PDF once
    Given the account table lists duplicate order links
    And successful order pages contain PDF labels, PDF file URLs, and other links
    When the batch scans the orders
    Then it fetches each distinct SendOwl order once with the account session
    And it submits each distinct HTTPS PDF link to Chrome once
    And it reports how many downloads Chrome started

  Scenario: No orders or PDFs
    Given the account lists no orders or the orders contain no PDF links
    When the batch finishes
    Then the progress tab reports the corresponding empty result

  Scenario: Continue after an order or download fails
    Given an order request fails or Chrome rejects a download
    When the batch reaches another PDF
    Then it continues processing
    And it reports both the started downloads and the failures

  Scenario: The source account tab is lost during a batch
    Given the original account tab is closed or navigated away
    When the batch tries to scan another order
    Then it stops and reports how many downloads had already started
