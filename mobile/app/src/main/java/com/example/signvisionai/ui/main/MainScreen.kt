package com.example.signvisionai.ui.main

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.signvisionai.data.DefaultDataRepository
import com.example.signvisionai.theme.SignVisionAITheme

@Composable
fun MainScreen(
  onItemClick: (Any) -> Unit,
  modifier: Modifier = Modifier,
  viewModel: MainScreenViewModel = viewModel { MainScreenViewModel(DefaultDataRepository()) },
) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
  val state by viewModel.uiState.collectAsStateWithLifecycle()
  when (state) {
    MainScreenUiState.Loading -> {
      // Blank
    }
    is MainScreenUiState.Success -> {
      MainScreen(data = (state as MainScreenUiState.Success).data, modifier = modifier)
    }
    is MainScreenUiState.Error -> {
      Text(ui.text("Error loading data: {0}", (state as MainScreenUiState.Error).throwable.message))
    }
  }
}

@Composable
internal fun MainScreen(data: List<String>, modifier: Modifier = Modifier) {
  Column(modifier) { data.forEach { Greeting(it) } }
}

@Composable
fun Greeting(name: String, modifier: Modifier = Modifier) {
    val ui = com.example.signvisionai.ui.language.LocalAppStrings.current
  Text(text = ui.text("Hello {0}!", name), modifier = modifier)
}

@Preview(showBackground = true)
@Composable
fun MainScreenPreview() {
  SignVisionAITheme { MainScreen(listOf("Android")) }
}

@Preview(showBackground = true, widthDp = 340)
@Composable
fun MainScreenPortraitPreview() {
  SignVisionAITheme { MainScreen(listOf("Android")) }
}
