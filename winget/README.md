# winget

`manifests/` holds the winget manifest for `hgunta.OpenToaster`, so people can run `winget install OpenToaster`.

To submit a version: fork [microsoft/winget-pkgs](https://github.com/microsoft/winget-pkgs) from the hgunta account, copy `manifests/h/hgunta/OpenToaster/<version>` to the same path in the fork, and open a pull request. Microsoft's bots validate it; a reviewer merges it in a few days.

For later versions, [wingetcreate](https://github.com/microsoft/winget-create) does it in one command: `wingetcreate update hgunta.OpenToaster -v <version> -u <installer url> --submit`.
